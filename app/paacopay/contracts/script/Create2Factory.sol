// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Create2} from "@openzeppelin/contracts/utils/Create2.sol";

/// @notice Minimal, reusable CREATE2 factory with caller-scoped salts to prevent salt front-running.
/// Deploys arbitrary bytecode at a deterministic address derived from this factory,
/// `keccak256(abi.encode(msg.sender, salt))`, and `bytecode`.
contract Create2Factory {
    event Deployed(address indexed deployedAddress, address indexed deployer, bytes32 indexed salt);

    /// @notice Deploys `bytecode` via CREATE2 using a salt scoped to `msg.sender`.
    /// @dev Payable so the deployed contract's constructor can receive an initial native balance.
    function deploy(bytes32 salt, bytes memory bytecode) external payable returns (address deployedAddress) {
        bytes32 scopedSalt = keccak256(abi.encode(msg.sender, salt));
        deployedAddress = Create2.deploy(msg.value, scopedSalt, bytecode);
        emit Deployed(deployedAddress, msg.sender, salt);
    }

    /// @notice Predicts the address `deploy` would produce for a given deployer, salt, and bytecode hash.
    function computeAddress(address deployer, bytes32 salt, bytes32 bytecodeHash) external view returns (address) {
        bytes32 scopedSalt = keccak256(abi.encode(deployer, salt));
        return Create2.computeAddress(scopedSalt, bytecodeHash);
    }
}
