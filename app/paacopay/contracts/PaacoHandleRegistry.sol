// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title PaacoHandleRegistry
/// @notice Non-custodial, permissionless @handle payname registry for Paaco Pay smart accounts on Arc.
/// @dev Enforces strict lowercase ASCII handle rules (3-24 chars: a-z, 0-9, single underscores,
///      alphanumeric first and last char) to prevent homoglyph and spoofing attacks. Each address
///      can hold at most one active handle at a time; claiming a new handle releases the previous one.
contract PaacoHandleRegistry {
    uint256 public constant MIN_HANDLE_LENGTH = 3;
    uint256 public constant MAX_HANDLE_LENGTH = 24;

    mapping(bytes32 handleHash => address owner) private _owners;
    mapping(address account => bytes32 handleHash) private _primaryHash;
    mapping(bytes32 handleHash => string handle) private _names;

    event HandleClaimed(bytes32 indexed handleHash, address indexed owner, string handle);
    event HandleReleased(bytes32 indexed handleHash, address indexed previousOwner, string handle);
    event HandleTransferred(
        bytes32 indexed handleHash,
        address indexed previousOwner,
        address indexed newOwner,
        string handle
    );

    error InvalidHandle();
    error HandleAlreadyTaken();
    error NoHandleOwned();
    error InvalidRecipient();
    error RecipientAlreadyOwnsHandle();

    /// @notice Claim a human-readable handle for `msg.sender`.
    /// @dev If `msg.sender` already owns another handle, the previous handle is released first.
    /// @param handle Lowercase handle without the leading `@` (e.g. "alice", "paaco_pay").
    function claimHandle(string calldata handle) external {
        if (!isValidHandle(handle)) revert InvalidHandle();

        bytes32 h = keccak256(bytes(handle));
        address currentOwner = _owners[h];
        if (currentOwner != address(0)) revert HandleAlreadyTaken();

        bytes32 existingHash = _primaryHash[msg.sender];
        if (existingHash != bytes32(0)) {
            string memory oldHandle = _names[existingHash];
            delete _owners[existingHash];
            delete _names[existingHash];
            emit HandleReleased(existingHash, msg.sender, oldHandle);
        }

        _owners[h] = msg.sender;
        _primaryHash[msg.sender] = h;
        _names[h] = handle;

        emit HandleClaimed(h, msg.sender, handle);
    }

    /// @notice Release the handle currently owned by `msg.sender`.
    function releaseHandle() external {
        bytes32 h = _primaryHash[msg.sender];
        if (h == bytes32(0)) revert NoHandleOwned();

        string memory oldHandle = _names[h];
        delete _owners[h];
        delete _primaryHash[msg.sender];
        delete _names[h];

        emit HandleReleased(h, msg.sender, oldHandle);
    }

    /// @notice Transfer `msg.sender`'s active handle to another address (e.g. a new smart account).
    /// @param newOwner Destination address that does not currently own a handle.
    function transferHandle(address newOwner) external {
        if (newOwner == address(0) || newOwner == msg.sender) revert InvalidRecipient();

        bytes32 h = _primaryHash[msg.sender];
        if (h == bytes32(0)) revert NoHandleOwned();
        if (_primaryHash[newOwner] != bytes32(0)) revert RecipientAlreadyOwnsHandle();

        string memory handleName = _names[h];
        _owners[h] = newOwner;
        delete _primaryHash[msg.sender];
        _primaryHash[newOwner] = h;

        emit HandleTransferred(h, msg.sender, newOwner, handleName);
    }

    /// @notice Resolve a handle string to its registered owner address, or `address(0)` if unclaimed.
    function resolve(string calldata handle) external view returns (address) {
        return _owners[keccak256(bytes(handle))];
    }

    /// @notice Resolve a pre-hashed handle to its registered owner address.
    function resolveHash(bytes32 handleHash) external view returns (address) {
        return _owners[handleHash];
    }

    /// @notice Reverse-resolve an account address to its active handle string (empty if none).
    function handleOf(address account) external view returns (string memory) {
        bytes32 h = _primaryHash[account];
        if (h == bytes32(0)) return "";
        return _names[h];
    }

    /// @notice Returns true if `handle` is syntactically valid and currently unclaimed.
    function isAvailable(string calldata handle) external view returns (bool) {
        if (!isValidHandle(handle)) return false;
        return _owners[keccak256(bytes(handle))] == address(0);
    }

    /// @notice Validates that a handle is 3-24 lowercase ASCII chars (`a-z`, `0-9`, `_`),
    ///         starts and ends with an alphanumeric character, and has no consecutive underscores.
    function isValidHandle(string calldata handle) public pure returns (bool) {
        bytes calldata b = bytes(handle);
        uint256 len = b.length;
        if (len < MIN_HANDLE_LENGTH || len > MAX_HANDLE_LENGTH) return false;

        bool prevUnderscore = false;
        for (uint256 i = 0; i < len; ) {
            bytes1 c = b[i];
            bool isAlphaNum = (c >= 0x61 && c <= 0x7A) || (c >= 0x30 && c <= 0x39);
            bool isUnderscore = (c == 0x5F);

            if (!isAlphaNum && !isUnderscore) return false;
            if (isUnderscore) {
                if (i == 0 || i == len - 1 || prevUnderscore) return false;
                prevUnderscore = true;
            } else {
                prevUnderscore = false;
            }

            unchecked {
                ++i;
            }
        }
        return true;
    }
}
