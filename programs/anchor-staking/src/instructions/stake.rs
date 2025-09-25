use crate::errors::ErrorCode;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

#[derive(Accounts)]
pub struct Stake<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        mut,
        constraint = stake_pool.stake_token_mint == stake_token_mint.key()
    )]
    pub stake_pool: Account<'info, StakePool>,

    #[account(
        mut,
        seeds = [
            b"user_stake".as_ref(),
            stake_pool.key().as_ref(),
            owner.key().as_ref(),
        ],
        bump = user_stake.bump,
        constraint = user_stake.owner == owner.key(),
    )]
    pub user_stake: Account<'info, UserStake>,

    pub stake_token_mint: Account<'info, token::Mint>,

    #[account(
        mut,
        constraint = user_token_account.mint == stake_token_mint.key(),
        constraint = user_token_account.owner == owner.key()
    )]
    pub user_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = stake_token_vault.key() == stake_pool.stake_token_vault
    )]
    pub stake_token_vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

impl<'info> Stake<'info> {
    pub fn transfer_context(&self) -> CpiContext<'_, '_, '_, 'info, Transfer<'info>> {
        CpiContext::new(
            self.token_program.to_account_info(),
            Transfer {
                from: self.user_token_account.to_account_info(),
                to: self.stake_token_vault.to_account_info(),
                authority: self.owner.to_account_info(),
            },
        )
    }
}

pub fn stake(ctx: Context<Stake>, amount: u64) -> Result<()> {
    // Verify amount is not zero
    require!(amount > 0, ErrorCode::ZeroStakeAmount);

    // Verify user has enough tokens
    require!(
        ctx.accounts.user_token_account.amount >= amount,
        ErrorCode::InsufficientTokenBalance
    );

    let clock = Clock::get()?;

    // Transfer tokens from user to vault
    token::transfer(ctx.accounts.transfer_context(), amount)?;

    // Update stake pool state
    let stake_pool = &mut ctx.accounts.stake_pool;
    stake_pool.total_staked = stake_pool.total_staked.checked_add(amount).unwrap();

    let user_stake = &mut ctx.accounts.user_stake;
    if user_stake.staked_amount == 0 {
        stake_pool.total_stakers = stake_pool.total_stakers.checked_add(1).unwrap();
    }

    // Update user stake state
    user_stake.staked_amount = user_stake.staked_amount.checked_add(amount).unwrap();
    user_stake.last_stake_ts = clock.unix_timestamp;
    user_stake.stake_count = user_stake.stake_count.checked_add(1).unwrap();

    Ok(())
}
