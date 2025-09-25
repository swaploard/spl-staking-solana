use crate::state::*;
use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount};

#[derive(Accounts)]
pub struct InitializePool<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    pub stake_token_mint: Account<'info, token::Mint>,

    #[account(
        init,
        seeds = [
            b"stake_pool".as_ref(),
            stake_token_mint.key().as_ref(),
        ],
        bump,
        payer = authority,
        space = StakePool::LEN
    )]
    pub stake_pool: Account<'info, StakePool>,

    #[account(
        init,
        seeds = [
            b"stake_vault".as_ref(),
            stake_pool.key().as_ref(),
        ],
        bump,
        payer = authority,
        token::mint = stake_token_mint,
        token::authority = stake_pool,
    )]
    pub stake_token_vault: Account<'info, TokenAccount>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn initialize_pool(ctx: Context<InitializePool>, pool_bump: u8) -> Result<()> {
    let stake_pool = &mut ctx.accounts.stake_pool;

    stake_pool.authority = ctx.accounts.authority.key();
    stake_pool.stake_token_mint = ctx.accounts.stake_token_mint.key();
    stake_pool.stake_token_vault = ctx.accounts.stake_token_vault.key();
    stake_pool.total_staked = 0;
    stake_pool.total_stakers = 0;
    stake_pool.bump = pool_bump;

    Ok(())
}
