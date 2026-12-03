// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IPaacoHandleRegistry {
    function resolve(string calldata handle) external view returns (address);
}

/// @title PaacoRouter
/// @notice Stateless, non-custodial payment router for Paaco Pay on Arc.
/// @dev Supports USDC & EURC transfers with onchain memos, @handle resolution via PaacoHandleRegistry,
///      and atomic multi-recipient split payouts. Holds zero user balances at rest.
contract PaacoRouter is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_MEMO_LENGTH = 140;
    uint256 public constant MAX_BATCH_RECIPIENTS = 50;

    IPaacoHandleRegistry public immutable handleRegistry;
    address public immutable USDC;
    address public immutable EURC;

    event PaymentSent(
        address indexed from,
        address indexed to,
        address indexed token,
        uint256 amount,
        bytes32 memoHash,
        string memo
    );
    event HandlePaymentSent(
        bytes32 indexed handleHash,
        address indexed from,
        address indexed to,
        address token,
        uint256 amount,
        string handle,
        string memo
    );
    event BatchPaymentSent(
        address indexed from,
        address indexed token,
        uint256 recipientCount,
        uint256 totalAmount,
        bytes32 memoHash,
        string memo
    );

    error ZeroAddress();
    error UnsupportedToken();
    error InvalidRecipient();
    error InvalidAmount();
    error MemoTooLong();
    error HandleNotFound();
    error EmptyBatch();
    error BatchTooLarge();
    error LengthMismatch();

    constructor(address handleRegistry_, address usdc_, address eurc_) {
        if (handleRegistry_ == address(0) || usdc_ == address(0) || eurc_ == address(0)) revert ZeroAddress();
        handleRegistry = IPaacoHandleRegistry(handleRegistry_);
        USDC = usdc_;
        EURC = eurc_;
    }

    /// @notice Send USDC or EURC to an address with an indexed onchain memo.
    function pay(address token, address recipient, uint256 amount, string calldata memo) external nonReentrant {
        _validateToken(token);
        _validateMemo(memo);
        _validateLeg(recipient, amount);

        IERC20(token).safeTransferFrom(msg.sender, recipient, amount);

        emit PaymentSent(msg.sender, recipient, token, amount, keccak256(bytes(memo)), memo);
    }

    /// @notice Resolve a recipient's @handle via `PaacoHandleRegistry` and send USDC or EURC with a memo.
    function payByHandle(
        address token,
        string calldata handle,
        uint256 amount,
        string calldata memo
    ) external nonReentrant returns (address recipient) {
        _validateToken(token);
        _validateMemo(memo);

        recipient = handleRegistry.resolve(handle);
        if (recipient == address(0)) revert HandleNotFound();
        _validateLeg(recipient, amount);

        IERC20(token).safeTransferFrom(msg.sender, recipient, amount);

        bytes32 memoHash = keccak256(bytes(memo));
        emit PaymentSent(msg.sender, recipient, token, amount, memoHash, memo);
        emit HandlePaymentSent(keccak256(bytes(handle)), msg.sender, recipient, token, amount, handle, memo);
    }

    /// @notice Atomically split a USDC or EURC payment across up to 50 recipient addresses.
    function batchPay(
        address token,
        address[] calldata recipients,
        uint256[] calldata amounts,
        string calldata memo
    ) external nonReentrant returns (uint256 totalAmount) {
        _validateToken(token);
        _validateMemo(memo);

        uint256 len = recipients.length;
        if (len == 0) revert EmptyBatch();
        if (len > MAX_BATCH_RECIPIENTS) revert BatchTooLarge();
        if (len != amounts.length) revert LengthMismatch();

        bytes32 memoHash = keccak256(bytes(memo));
        IERC20 erc20 = IERC20(token);

        for (uint256 i = 0; i < len; ) {
            address recipient = recipients[i];
            uint256 amount = amounts[i];
            _validateLeg(recipient, amount);

            totalAmount += amount;
            erc20.safeTransferFrom(msg.sender, recipient, amount);
            emit PaymentSent(msg.sender, recipient, token, amount, memoHash, memo);

            unchecked {
                ++i;
            }
        }

        emit BatchPaymentSent(msg.sender, token, len, totalAmount, memoHash, memo);
    }

    /// @notice Atomically split a USDC or EURC payment across up to 50 registered @handles.
    function batchPayByHandles(
        address token,
        string[] calldata handles,
        uint256[] calldata amounts,
        string calldata memo
    ) external nonReentrant returns (uint256 totalAmount) {
        _validateToken(token);
        _validateMemo(memo);

        uint256 len = handles.length;
        if (len == 0) revert EmptyBatch();
        if (len > MAX_BATCH_RECIPIENTS) revert BatchTooLarge();
        if (len != amounts.length) revert LengthMismatch();

        bytes32 memoHash = keccak256(bytes(memo));

        for (uint256 i = 0; i < len; ) {
            uint256 amount = amounts[i];
            totalAmount += amount;
            _payHandleLeg(token, handles[i], amount, memoHash, memo);

            unchecked {
                ++i;
            }
        }

        emit BatchPaymentSent(msg.sender, token, len, totalAmount, memoHash, memo);
    }

    function _payHandleLeg(
        address token,
        string calldata handle,
        uint256 amount,
        bytes32 memoHash,
        string calldata memo
    ) private {
        address recipient = handleRegistry.resolve(handle);
        if (recipient == address(0)) revert HandleNotFound();
        _validateLeg(recipient, amount);

        IERC20(token).safeTransferFrom(msg.sender, recipient, amount);
        emit PaymentSent(msg.sender, recipient, token, amount, memoHash, memo);
        emit HandlePaymentSent(keccak256(bytes(handle)), msg.sender, recipient, token, amount, handle, memo);
    }

    function _validateToken(address token) private view {
        if (token != USDC && token != EURC) revert UnsupportedToken();
    }

    function _validateMemo(string calldata memo) private pure {
        if (bytes(memo).length > MAX_MEMO_LENGTH) revert MemoTooLong();
    }

    function _validateLeg(address recipient, uint256 amount) private view {
        if (recipient == address(0) || recipient == msg.sender) revert InvalidRecipient();
        if (amount == 0) revert InvalidAmount();
    }
}
