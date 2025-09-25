use anchor_lang::prelude::*;

#[account]
pub struct StakePool {
    /// Authority that can manage the staking pool
    pub authority: Pubkey,

    /// The mint of the token that can be staked
    pub stake_token_mint: Pubkey,

    /// The vault where staked tokens are stored
    pub stake_token_vault: Pubkey,

    /// Total amount of tokens staked
    pub total_staked: u64,

    /// Total number of stakers
    pub total_stakers: u32,

    /// Bump for PDA derivation
    pub bump: u8,
}

#[account]
pub struct UserStake {
    /// The owner of this stake account
    pub owner: Pubkey,

    /// Amount of tokens currently staked
    pub staked_amount: u64,

    /// Timestamp when the user first staked
    pub initial_stake_ts: i64,

    /// Timestamp of the last stake
    pub last_stake_ts: i64,

    /// Timestamp of the last unstake
    pub last_unstake_ts: i64,

    /// Number of stake actions performed
    pub stake_count: u32,

    /// Number of unstake actions performed
    pub unstake_count: u32,

    /// Bump for PDA derivation
    pub bump: u8,
}

impl StakePool {
    pub const LEN: usize = 8 + // discriminator
        32 + // authority
        32 + // stake_token_mint
        32 + // stake_token_vault
        8 + // total_staked
        4 + // total_stakers
        1; // bump
}

impl UserStake {
    pub const LEN: usize = 8 + // discriminator
        32 + // owner
        8 + // staked_amount
        8 + // initial_stake_ts
        8 + // last_stake_ts
        8 + // last_unstake_ts
        4 + // stake_count
        4 + // unstake_count
        1; // bump
}
