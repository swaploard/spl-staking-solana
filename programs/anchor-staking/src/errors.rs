use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Insufficient staked amount")]
    InsufficientStakedAmount,

    #[msg("Invalid token account owner")]
    InvalidTokenAccountOwner,

    #[msg("Invalid user stake account")]
    InvalidUserStakeAccount,

    #[msg("Stake amount must be greater than 0")]
    ZeroStakeAmount,

    #[msg("Insufficient token balance")]
    InsufficientTokenBalance,
}
