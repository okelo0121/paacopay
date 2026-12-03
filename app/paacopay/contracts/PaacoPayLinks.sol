// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PaacoPayLinks
/// @notice Non-custodial onchain payment requests and shareable pay links for USDC & EURC on Arc.
/// @dev Funds transfer directly from payer to recipient via `safeTransferFrom` on fulfillment and
///      never rest in this contract. Immutable token allowlist prevents malicious token injection.
contract PaacoPayLinks is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_MEMO_LENGTH = 140;

    enum Status {
        None,
        Open,
        Paid,
        Cancelled
    }

    struct PaymentRequest {
        address recipient;
        address token;
        uint256 amount;
        uint64 createdAt;
        uint64 expiresAt;
        Status status;
        address payer;
        uint64 paidAt;
        bytes32 memoHash;
    }

    address public immutable USDC;
    address public immutable EURC;

    mapping(address creator => uint256 nonce) public nonces;
    mapping(bytes32 requestId => PaymentRequest request) private _requests;

    event RequestCreated(
        bytes32 indexed requestId,
        address indexed recipient,
        address indexed token,
        uint256 amount,
        uint64 expiresAt,
        bytes32 memoHash,
        string memo
    );
    event RequestPaid(
        bytes32 indexed requestId,
        address indexed recipient,
        address indexed payer,
        address token,
        uint256 amount
    );
    event RequestCancelled(bytes32 indexed requestId, address indexed recipient);

    error ZeroAddress();
    error UnsupportedToken();
    error InvalidAmount();
    error InvalidExpiry();
    error MemoTooLong();
    error RequestNotOpen();
    error RequestExpired();
    error CannotPaySelf();
    error NotRequestRecipient();

    constructor(address usdc_, address eurc_) {
        if (usdc_ == address(0) || eurc_ == address(0)) revert ZeroAddress();
        USDC = usdc_;
        EURC = eurc_;
    }

    /// @notice Create a new onchain payment request for `msg.sender`.
    /// @param token Must be Arc USDC or EURC.
    /// @param amount Exact token amount in base units (6 decimals).
    /// @param expiresAt Unix timestamp after which the request cannot be paid, or `0` for no expiry.
    /// @param memo Short human-readable label (max 140 bytes), emitted in event and hashed onchain.
    /// @return requestId Deterministic unique identifier for the shareable pay link.
    function createRequest(
        address token,
        uint256 amount,
        uint64 expiresAt,
        string calldata memo
    ) external returns (bytes32 requestId) {
        if (token != USDC && token != EURC) revert UnsupportedToken();
        if (amount == 0) revert InvalidAmount();
        if (expiresAt != 0 && expiresAt <= block.timestamp) revert InvalidExpiry();
        if (bytes(memo).length > MAX_MEMO_LENGTH) revert MemoTooLong();

        uint256 nextNonce;
        unchecked {
            nextNonce = ++nonces[msg.sender];
        }

        requestId = keccak256(abi.encode(block.chainid, address(this), msg.sender, nextNonce));
        bytes32 memoHash = keccak256(bytes(memo));

        _requests[requestId] = PaymentRequest({
            recipient: msg.sender,
            token: token,
            amount: amount,
            createdAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            status: Status.Open,
            payer: address(0),
            paidAt: 0,
            memoHash: memoHash
        });

        emit RequestCreated(requestId, msg.sender, token, amount, expiresAt, memoHash, memo);
    }

    /// @notice Fulfill an open payment request in one call after ERC-20 approval (or batched via EIP-5792).
    /// @param requestId Unique identifier of the payment request.
    function fulfillRequest(bytes32 requestId) external nonReentrant {
        PaymentRequest storage req = _requests[requestId];
        if (req.status != Status.Open) revert RequestNotOpen();
        if (req.expiresAt != 0 && block.timestamp > req.expiresAt) revert RequestExpired();
        if (msg.sender == req.recipient) revert CannotPaySelf();

        address recipient = req.recipient;
        address token = req.token;
        uint256 amount = req.amount;

        // Effects before interaction
        req.status = Status.Paid;
        req.payer = msg.sender;
        req.paidAt = uint64(block.timestamp);

        IERC20(token).safeTransferFrom(msg.sender, recipient, amount);

        emit RequestPaid(requestId, recipient, msg.sender, token, amount);
    }

    /// @notice Cancel an open payment request. Only callable by its recipient.
    /// @param requestId Unique identifier of the payment request.
    function cancelRequest(bytes32 requestId) external {
        PaymentRequest storage req = _requests[requestId];
        if (req.status != Status.Open) revert RequestNotOpen();
        if (msg.sender != req.recipient) revert NotRequestRecipient();

        req.status = Status.Cancelled;

        emit RequestCancelled(requestId, msg.sender);
    }

    /// @notice Read full onchain details for a payment request.
    function getRequest(bytes32 requestId) external view returns (PaymentRequest memory) {
        return _requests[requestId];
    }

    /// @notice Returns true if `requestId` is currently open and not expired.
    function isPayable(bytes32 requestId) external view returns (bool) {
        PaymentRequest storage req = _requests[requestId];
        if (req.status != Status.Open) return false;
        if (req.expiresAt != 0 && block.timestamp > req.expiresAt) return false;
        return true;
    }
}
