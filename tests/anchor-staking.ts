import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { AnchorStaking } from "../target/types/anchor_staking";
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createMint,
  createAccount,
  mintTo,
  getAccount,
} from "@solana/spl-token";
import { assert } from "chai";

describe("anchor_staking", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace
    .AnchorStaking as Program<AnchorStaking>;

  let stakingMint: PublicKey;
  let userTokenAccount: PublicKey;
  let stakePool: PublicKey;
  let stakeVault: PublicKey;
  let userStake: PublicKey;
  let poolBump: number;
  let userStakeBump: number;

  const stakeAmount = new anchor.BN(1_000_000_000); // 1 token with 9 decimals
  const unstakeAmount = new anchor.BN(500_000_000); // 0.5 token

  before(async () => {
    console.log("\n=== Setting up Test Environment ===");

    // Create new token mint
    stakingMint = await createMint(
      provider.connection,
      provider.wallet.payer,
      provider.wallet.publicKey,
      null,
      9
    );
    console.log("Created Test Token:", stakingMint.toString());

    // Create user token account
    userTokenAccount = await createAccount(
      provider.connection,
      provider.wallet.payer,
      stakingMint,
      provider.wallet.publicKey
    );
    console.log("Created User Token Account:", userTokenAccount.toString());

    // Mint tokens to user
    await mintTo(
      provider.connection,
      provider.wallet.payer,
      stakingMint,
      userTokenAccount,
      provider.wallet.payer,
      2_000_000_000 // 2 tokens
    );
    console.log("Minted 2 tokens to user");

    // Get PDAs
    [stakePool, poolBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("stake_pool"), stakingMint.toBuffer()],
      program.programId
    );
    console.log("Stake Pool PDA:", stakePool.toString());

    [stakeVault] = PublicKey.findProgramAddressSync(
      [Buffer.from("stake_vault"), stakePool.toBuffer()],
      program.programId
    );
    console.log("Stake Vault PDA:", stakeVault.toString());

    [userStake, userStakeBump] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("user_stake"),
        stakePool.toBuffer(),
        provider.wallet.publicKey.toBuffer(),
      ],
      program.programId
    );
    console.log("User Stake PDA:", userStake.toString());
  });

  it("Initializes the staking pool", async () => {
    console.log("\n=== Initializing Staking Pool ===");
    const tx = await program.methods
      .initializePool(poolBump)
      .accounts({
        authority: provider.wallet.publicKey,
        stakeTokenMint: stakingMint,
        // @ts-ignore
        stakePool: stakePool,
        stakeTokenVault: stakeVault,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .rpc();
    console.log("Transaction signature:", tx);

    const poolAccount = await program.account.stakePool.fetch(stakePool);
    console.log("\n=== Pool State ===");
    console.log("Pool Address:", stakePool.toString());
    console.log("Authority:", poolAccount.authority.toString());
    console.log("Token Mint:", poolAccount.stakeTokenMint.toString());
    console.log("Vault:", poolAccount.stakeTokenVault.toString());
    console.log("Total Staked:", poolAccount.totalStaked.toString());
    console.log("Total Stakers:", poolAccount.totalStakers);

    assert.ok(poolAccount.authority.equals(provider.wallet.publicKey));
    assert.ok(poolAccount.stakeTokenMint.equals(stakingMint));
    assert.ok(poolAccount.stakeTokenVault.equals(stakeVault));
    assert.ok(poolAccount.totalStaked.eq(new anchor.BN(0)));
    assert.equal(poolAccount.totalStakers, 0);
  });

  it("Initializes a user stake account", async () => {
    console.log("\n=== Initializing User Stake Account ===");
    const tx = await program.methods
      .initializeUserStake(userStakeBump)
      .accounts({
        owner: provider.wallet.publicKey,
        stakePool: stakePool,
        // @ts-ignore
        userStake: userStake,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    console.log("Transaction signature:", tx);

    const userStakeAccount = await program.account.userStake.fetch(userStake);
    console.log("\n=== User Stake State ===");
    console.log("User Stake Address:", userStake.toString());
    console.log("Owner:", userStakeAccount.owner.toString());
    console.log("Staked Amount:", userStakeAccount.stakedAmount.toString());
    console.log("Stake Count:", userStakeAccount.stakeCount);
    console.log("Unstake Count:", userStakeAccount.unstakeCount);

    assert.ok(userStakeAccount.owner.equals(provider.wallet.publicKey));
    assert.ok(userStakeAccount.stakedAmount.eq(new anchor.BN(0)));
    assert.equal(userStakeAccount.stakeCount, 0);
    assert.equal(userStakeAccount.unstakeCount, 0);
  });

  it("Stakes tokens", async () => {
    const beforeUserBalance = (
      await getAccount(provider.connection, userTokenAccount)
    ).amount;

    console.log("\n=== Staking Tokens ===");
    console.log("Initial User Balance:", beforeUserBalance.toString());
    console.log("Amount to Stake:", stakeAmount.toString());

    const tx = await program.methods
      .stake(stakeAmount)
      .accounts({
        owner: provider.wallet.publicKey,
        stakePool: stakePool,
        // @ts-ignore
        userStake: userStake,
        stakeTokenMint: stakingMint,
        userTokenAccount: userTokenAccount,
        stakeTokenVault: stakeVault,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    console.log("Transaction signature:", tx);

    // Verify pool state
    const poolAccount = await program.account.stakePool.fetch(stakePool);
    console.log("\n=== Pool State After Stake ===");
    console.log("Total Staked:", poolAccount.totalStaked.toString());
    console.log("Total Stakers:", poolAccount.totalStakers);

    // Verify user stake state
    const userStakeAccount = await program.account.userStake.fetch(userStake);
    console.log("\n=== User Stake State After Stake ===");
    console.log("Staked Amount:", userStakeAccount.stakedAmount.toString());
    console.log("Stake Count:", userStakeAccount.stakeCount);

    // Verify token balances
    const afterUserBalance = (
      await getAccount(provider.connection, userTokenAccount)
    ).amount;
    const vaultBalance = (await getAccount(provider.connection, stakeVault))
      .amount;

    console.log("\n=== Token Balances After Stake ===");
    console.log(
      "User Balance Change:",
      (beforeUserBalance - afterUserBalance).toString()
    );
    console.log("Vault Balance:", vaultBalance.toString());

    assert.equal(
      BigInt(beforeUserBalance - afterUserBalance),
      BigInt(stakeAmount.toString()),
      "User balance should decrease by stake amount"
    );
    assert.equal(
      BigInt(vaultBalance),
      BigInt(stakeAmount.toString()),
      "Vault should receive stake amount"
    );
  });

  it("Unstakes tokens", async () => {
    const beforeUserBalance = (
      await getAccount(provider.connection, userTokenAccount)
    ).amount;

    console.log("\n=== Unstaking Tokens ===");
    console.log("Initial User Balance:", beforeUserBalance.toString());
    console.log("Amount to Unstake:", unstakeAmount.toString());

    const tx = await program.methods
      .unstake(unstakeAmount)
      .accounts({
        owner: provider.wallet.publicKey,
        stakePool: stakePool,
        // @ts-ignore
        userStake: userStake,
        stakeTokenMint: stakingMint,
        userTokenAccount: userTokenAccount,
        stakeTokenVault: stakeVault,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    console.log("Transaction signature:", tx);

    // Verify pool state
    const poolAccount = await program.account.stakePool.fetch(stakePool);
    console.log("\n=== Pool State After Unstake ===");
    console.log("Total Staked:", poolAccount.totalStaked.toString());
    console.log("Total Stakers:", poolAccount.totalStakers);

    // Verify user stake state
    const userStakeAccount = await program.account.userStake.fetch(userStake);
    console.log("\n=== User Stake State After Unstake ===");
    console.log("Remaining Staked:", userStakeAccount.stakedAmount.toString());
    console.log("Unstake Count:", userStakeAccount.unstakeCount);

    // Verify token balances
    const afterUserBalance = (
      await getAccount(provider.connection, userTokenAccount)
    ).amount;
    const vaultBalance = (await getAccount(provider.connection, stakeVault))
      .amount;

    console.log("\n=== Token Balances After Unstake ===");
    console.log(
      "User Balance Change:",
      (afterUserBalance - beforeUserBalance).toString()
    );
    console.log("Vault Balance:", vaultBalance.toString());

    assert.equal(
      BigInt(afterUserBalance - beforeUserBalance),
      BigInt(unstakeAmount.toString()),
      "User balance should increase by unstake amount"
    );
    assert.equal(
      BigInt(vaultBalance),
      BigInt(stakeAmount.sub(unstakeAmount).toString()),
      "Vault balance should decrease by unstake amount"
    );
  });

  it("Fails to unstake more than staked amount", async () => {
    console.log("\n=== Testing Unstake Error Case ===");
    console.log("Attempting to unstake:", "1000 tokens (more than staked)");

    try {
      await program.methods
        .unstake(new anchor.BN(1_000_000_000_000))
        .accounts({
          owner: provider.wallet.publicKey,
          stakePool: stakePool,
          // @ts-ignore
          userStake: userStake,
          stakeTokenMint: stakingMint,
          userTokenAccount: userTokenAccount,
          stakeTokenVault: stakeVault,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      assert.fail("Should have failed with insufficient staked amount");
    } catch (error) {
      console.log("Error caught successfully:", error.message);
      assert.include(
        error.message,
        "InsufficientStakedAmount",
        "Expected InsufficientStakedAmount error"
      );
    }
  });

  it("Fails to stake zero tokens", async () => {
    console.log("\n=== Testing Zero Stake Amount Error ===");
    console.log("Attempting to stake 0 tokens");

    try {
      await program.methods
        .stake(new anchor.BN(0))
        .accounts({
          owner: provider.wallet.publicKey,
          stakePool: stakePool,
          // @ts-ignore
          userStake: userStake,
          stakeTokenMint: stakingMint,
          userTokenAccount: userTokenAccount,
          stakeTokenVault: stakeVault,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      assert.fail("Should have failed with zero stake amount");
    } catch (error) {
      console.log("Error caught successfully:", error.message);
      assert.include(
        error.message,
        "ZeroStakeAmount",
        "Expected ZeroStakeAmount error"
      );
    }
  });

  it("Fails to stake more than balance", async () => {
    console.log("\n=== Testing Insufficient Balance Error ===");
    const userBalance = (
      await getAccount(provider.connection, userTokenAccount)
    ).amount;
    const tooMuchAmount = new anchor.BN(
      BigInt(userBalance) + BigInt(1_000_000_000)
    );
    console.log("User Balance:", userBalance.toString());
    console.log("Attempting to stake:", tooMuchAmount.toString());

    try {
      await program.methods
        .stake(tooMuchAmount)
        .accounts({
          owner: provider.wallet.publicKey,
          stakePool: stakePool,
          // @ts-ignore
          userStake: userStake,
          stakeTokenMint: stakingMint,
          userTokenAccount: userTokenAccount,
          stakeTokenVault: stakeVault,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      assert.fail("Should have failed with insufficient balance");
    } catch (error) {
      console.log("Error caught successfully:", error.message);
      assert.include(
        error.message,
        "InsufficientTokenBalance",
        "Expected InsufficientTokenBalance error"
      );
    }
  });
});