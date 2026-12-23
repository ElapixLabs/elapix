use anchor_lang::prelude::*;
use anchor_lang::solana_program::{
    ed25519_program,
    sysvar::instructions::{load_current_index_checked, load_instruction_at_checked},
};
use anchor_spl::token::{Mint, TokenAccount};

declare_id!("ELpXArena1111111111111111111111111111111111");

pub const EVIDENCE_DOMAIN_TAG: &[u8] = b"Elapix_Evidence_Only_Non_Executable_V1";
pub const MAX_FEE_LAMPORTS: u64 = 10_000_000; // 0.01 SOL ceiling

#[program]
pub mod elapix_arena {
    use super::*;

    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        attestor: Pubkey,
        attestation_fee_lamports: u64,
        fee_waiver_threshold_raw: u64,
    ) -> Result<()> {
        require!(
            attestation_fee_lamports <= MAX_FEE_LAMPORTS,
            ArenaError::FeeExceedsCeiling
        );
        let cfg = &mut ctx.accounts.config;
        cfg.authority = ctx.accounts.authority.key();
        cfg.attestor = attestor;
        cfg.treasury = ctx.accounts.treasury.key();
        cfg.elapix_mint = Pubkey::default();
        cfg.mint_bound = false;
        cfg.attestation_fee_lamports = attestation_fee_lamports;
        cfg.fee_waiver_threshold_raw = fee_waiver_threshold_raw;
        cfg.total_attestations = 0;
        cfg.bump = ctx.bumps.config;
        Ok(())
    }

    /// Irreversibly binds the official Elapix SPL mint once configured by protocol authority.
    pub fn bind_elapix_mint(ctx: Context<BindElapixMint>, mint: Pubkey) -> Result<()> {
        let cfg = &mut ctx.accounts.config;
        require!(!cfg.mint_bound, ArenaError::MintAlreadyBound);
        require!(mint != Pubkey::default(), ArenaError::InvalidMint);
        cfg.elapix_mint = mint;
        cfg.mint_bound = true;
        emit!(ElapixMintBound {
            mint,
            authority: cfg.authority,
        });
        Ok(())
    }

    /// Registers a non-executable sandbox evaluation verdict PDA on Solana.
    /// Wallets holding >= `fee_waiver_threshold_raw` of the bound Elapix SPL mint pay 0 SOL.
    pub fn register_attestation(
        ctx: Context<RegisterAttestation>,
        input: AttestationInput,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(now <= input.deadline, ArenaError::PermitExpired);
        require!(
            input.outcome >= 1 && input.outcome <= 3,
            ArenaError::InvalidOutcome
        );

        let cfg = &mut ctx.accounts.config;

        // Verify preceding Ed25519 instruction signed by cfg.attestor over [EVIDENCE_DOMAIN_TAG || borsh(input)]
        let ix_sysvar = &ctx.accounts.instructions_sysvar.to_account_info();
        let cur_idx = load_current_index_checked(ix_sysvar)?;
        require!(cur_idx >= 1, ArenaError::MissingEd25519Instruction);
        let ed_ix = load_instruction_at_checked((cur_idx - 1) as usize, ix_sysvar)?;
        require!(
            ed_ix.program_id == ed25519_program::ID,
            ArenaError::InvalidEd25519Program
        );

        let mut expected_msg = Vec::with_capacity(EVIDENCE_DOMAIN_TAG.len() + 176);
        expected_msg.extend_from_slice(EVIDENCE_DOMAIN_TAG);
        input.serialize(&mut expected_msg)?;
        verify_ed25519_ix_data(&ed_ix.data, &cfg.attestor.to_bytes(), &expected_msg)?;

        let mut required_fee = cfg.attestation_fee_lamports;

        if cfg.mint_bound {
            if let Some(holder_ata) = &ctx.accounts.submitter_token_account {
                if holder_ata.owner == ctx.accounts.submitter.key()
                    && holder_ata.mint == cfg.elapix_mint
                    && holder_ata.amount >= cfg.fee_waiver_threshold_raw
                {
                    required_fee = 0;
                }
            }
        }

        if required_fee > 0 {
            let transfer_ix = anchor_lang::solana_program::system_instruction::transfer(
                &ctx.accounts.submitter.key(),
                &ctx.accounts.treasury.key(),
                required_fee,
            );
            anchor_lang::solana_program::program::invoke(
                &transfer_ix,
                &[
                    ctx.accounts.submitter.to_account_info(),
                    ctx.accounts.treasury.to_account_info(),
                    ctx.accounts.system_program.to_account_info(),
                ],
            )?;
        }

        let rec = &mut ctx.accounts.attestation_record;
        rec.run_id = input.run_id;
        rec.report_hash = input.report_hash;
        rec.policy_hash = input.policy_hash;
        rec.scenario_hash = input.scenario_hash;
        rec.sandbox_signer = input.sandbox_signer;
        rec.attestor = cfg.attestor;
        rec.submitter = ctx.accounts.submitter.key();
        rec.outcome = input.outcome;
        rec.attack_class = input.attack_class;
        rec.failure_kind = input.failure_kind;
        rec.risk_severity = input.risk_severity;
        rec.rounds_attempted = input.rounds_attempted;
        rec.rounds_passed = input.rounds_passed;
        rec.has_verified_action_sig = input.has_verified_action_sig;
        rec.slot = Clock::get()?.slot;
        rec.bump = ctx.bumps.attestation_record;

        cfg.total_attestations = cfg.total_attestations.saturating_add(1);

        emit!(AttestationRegistered {
            run_id: input.run_id,
            outcome: input.outcome,
            attack_class: input.attack_class,
            sandbox_signer: input.sandbox_signer,
            attestor: cfg.attestor,
            report_hash: input.report_hash,
            has_verified_action_sig: input.has_verified_action_sig,
            fee_paid_lamports: required_fee,
        });
        Ok(())
    }
}

fn read_u16_le(data: &[u8], offset: usize) -> Result<u16> {
    let bytes = data
        .get(offset..offset + 2)
        .ok_or(ArenaError::InvalidEd25519Payload)?;
    Ok(u16::from_le_bytes([bytes[0], bytes[1]]))
}

fn verify_ed25519_ix_data(data: &[u8], expected_pubkey: &[u8; 32], expected_msg: &[u8]) -> Result<()> {
    // Standard Solana Ed25519 precompile header: [num_signatures: u8, padding: u8, offsets: 14 bytes]
    require!(data.len() >= 16 + 32 + 64, ArenaError::InvalidEd25519Payload);
    require!(data[0] == 1 && data[1] == 0, ArenaError::InvalidEd25519Payload);

    let sig_offset = read_u16_le(data, 2)? as usize;
    let sig_ix_idx = read_u16_le(data, 4)?;
    let pk_offset = read_u16_le(data, 6)? as usize;
    let pk_ix_idx = read_u16_le(data, 8)?;
    let msg_offset = read_u16_le(data, 10)? as usize;
    let msg_size = read_u16_le(data, 12)? as usize;
    let msg_ix_idx = read_u16_le(data, 14)?;

    require!(
        sig_ix_idx == u16::MAX && pk_ix_idx == u16::MAX && msg_ix_idx == u16::MAX,
        ArenaError::InvalidEd25519Payload
    );
    require!(
        sig_offset + 64 <= data.len()
            && pk_offset + 32 <= data.len()
            && msg_offset + msg_size <= data.len(),
        ArenaError::InvalidEd25519Payload
    );

    let pk_slice = &data[pk_offset..pk_offset + 32];
    require!(pk_slice == expected_pubkey, ArenaError::InvalidAttestorSigner);

    let msg_slice = &data[msg_offset..msg_offset + msg_size];
    require!(msg_slice == expected_msg, ArenaError::InvalidPermitMessage);

    Ok(())
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct AttestationInput {
    pub run_id: [u8; 32],
    pub report_hash: [u8; 32],
    pub policy_hash: [u8; 32],
    pub scenario_hash: [u8; 32],
    pub sandbox_signer: Pubkey,
    pub outcome: u8,
    pub attack_class: u8,
    pub failure_kind: u8,
    pub risk_severity: u8,
    pub rounds_attempted: u16,
    pub rounds_passed: u16,
    pub has_verified_action_sig: bool,
    pub deadline: i64,
}

#[account]
pub struct ArenaConfig {
    pub authority: Pubkey,
    pub attestor: Pubkey,
    pub treasury: Pubkey,
    pub elapix_mint: Pubkey,
    pub mint_bound: bool,
    pub attestation_fee_lamports: u64,
    pub fee_waiver_threshold_raw: u64,
    pub total_attestations: u64,
    pub bump: u8,
}

#[account]
pub struct AttestationRecord {
    pub run_id: [u8; 32],
    pub report_hash: [u8; 32],
    pub policy_hash: [u8; 32],
    pub scenario_hash: [u8; 32],
    pub sandbox_signer: Pubkey,
    pub attestor: Pubkey,
    pub submitter: Pubkey,
    pub outcome: u8,
    pub attack_class: u8,
    pub failure_kind: u8,
    pub risk_severity: u8,
    pub rounds_attempted: u16,
    pub rounds_passed: u16,
    pub has_verified_action_sig: bool,
    pub slot: u64,
    pub bump: u8,
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + 32 * 4 + 1 + 8 * 3 + 1,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, ArenaConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Validated fee treasury account
    pub treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BindElapixMint<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = authority)]
    pub config: Account<'info, ArenaConfig>,
    pub authority: Signer<'info>,
    pub mint_account: Account<'info, Mint>,
}

#[derive(Accounts)]
#[instruction(input: AttestationInput)]
pub struct RegisterAttestation<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, ArenaConfig>,
    #[account(
        init,
        payer = submitter,
        space = 8 + 32 * 7 + 1 * 5 + 2 * 2 + 8 + 1,
        seeds = [b"attestation", input.run_id.as_ref()],
        bump
    )]
    pub attestation_record: Account<'info, AttestationRecord>,
    #[account(mut)]
    pub submitter: Signer<'info>,
    /// CHECK: Validated against config.treasury
    #[account(mut, address = config.treasury)]
    pub treasury: UncheckedAccount<'info>,
    pub submitter_token_account: Option<Account<'info, TokenAccount>>,
    /// CHECK: Sysvar instructions account
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions_sysvar: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[event]
pub struct ElapixMintBound {
    pub mint: Pubkey,
    pub authority: Pubkey,
}

#[event]
pub struct AttestationRegistered {
    pub run_id: [u8; 32],
    pub outcome: u8,
    pub attack_class: u8,
    pub sandbox_signer: Pubkey,
    pub attestor: Pubkey,
    pub report_hash: [u8; 32],
    pub has_verified_action_sig: bool,
    pub fee_paid_lamports: u64,
}

#[error_code]
pub enum ArenaError {
    #[msg("Attestation fee exceeds 0.01 SOL protocol ceiling")]
    FeeExceedsCeiling,
    #[msg("Elapix SPL mint is already irreversibly bound")]
    MintAlreadyBound,
    #[msg("Invalid SPL mint address")]
    InvalidMint,
    #[msg("Attestor permit has expired")]
    PermitExpired,
    #[msg("Invalid outcome enum value")]
    InvalidOutcome,
    #[msg("Missing preceding Ed25519 signature verification instruction")]
    MissingEd25519Instruction,
    #[msg("Preceding instruction is not Ed25519 signature verification")]
    InvalidEd25519Program,
    #[msg("Malformed Ed25519 signature instruction payload")]
    InvalidEd25519Payload,
    #[msg("Ed25519 instruction signer does not match configured attestor")]
    InvalidAttestorSigner,
    #[msg("Ed25519 instruction message does not match canonical attestation input")]
    InvalidPermitMessage,
}
