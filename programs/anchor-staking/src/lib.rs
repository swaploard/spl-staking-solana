use anchor_lang::prelude::*;

pub mod errors;
pub mod instructions;
pub mod state;

pub use instructions::*;
pub use state::*;

declare_id!("CmVvS5XYq6zSH6yGwS7eb541MvQ7s5TCTfLNjkTmhAqt");

#[program]
pub mod anchor_staking {
    use super::*;

    /// Initialize a new staking pool
    pub fn initialize_pool(ctx: Context<InitializePool>, pool_bump: u8) -> Result<()> {
        instructions::initialize_pool(ctx, pool_bump)
    }

    /// Initialize a user's stake account
    pub fn initialize_user_stake(
        ctx: Context<InitializeUserStake>,
        user_stake_bump: u8,
    ) -> Result<()> {
        instructions::initialize_user_stake(ctx, user_stake_bump)
    }

    /// Stake tokens into the pool
    pub fn stake(ctx: Context<Stake>, amount: u64) -> Result<()> {
        instructions::stake(ctx, amount)
    }

    /// Unstake tokens from the pool
    pub fn unstake(ctx: Context<Unstake>, amount: u64) -> Result<()> {
        instructions::unstake(ctx, amount)
    }
}

#[derive(Accounts)]
pub struct Initialize {}
