use crate::state::*;
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct InitializeUserStake<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    pub stake_pool: Account<'info, StakePool>,

    #[account(
        init,
        seeds = [
            b"user_stake".as_ref(),
            stake_pool.key().as_ref(),
            owner.key().as_ref(),
        ],
        bump,
        payer = owner,
        space = UserStake::LEN
    )]
    pub user_stake: Account<'info, UserStake>,

    pub system_program: Program<'info, System>,
}

pub fn initialize_user_stake(ctx: Context<InitializeUserStake>, user_stake_bump: u8) -> Result<()> {
    let user_stake = &mut ctx.accounts.user_stake;
    let clock = Clock::get()?;

    user_stake.owner = ctx.accounts.owner.key();
    user_stake.staked_amount = 0;
    user_stake.initial_stake_ts = clock.unix_timestamp;
    user_stake.last_stake_ts = clock.unix_timestamp;
    user_stake.last_unstake_ts = clock.unix_timestamp;
    user_stake.stake_count = 0;
    user_stake.unstake_count = 0;
    user_stake.bump = user_stake_bump;

    Ok(())
}
