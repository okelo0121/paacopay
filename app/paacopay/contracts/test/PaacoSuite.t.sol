// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Test } from "forge-std/Test.sol";
import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import { PaacoHandleRegistry } from "../PaacoHandleRegistry.sol";
import { PaacoPayLinks } from "../PaacoPayLinks.sol";
import { PaacoRouter } from "../PaacoRouter.sol";

contract MockStablecoin is ERC20 {
    constructor(string memory name_, string memory symbol_) ERC20(name_, symbol_) {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract PaacoSuiteTest is Test {
    MockStablecoin internal usdc;
    MockStablecoin internal eurc;
    MockStablecoin internal rogueToken;

    PaacoHandleRegistry internal registry;
    PaacoPayLinks internal payLinks;
    PaacoRouter internal router;

    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");

    function setUp() public {
        usdc = new MockStablecoin("USD Coin", "USDC");
        eurc = new MockStablecoin("Euro Coin", "EURC");
        rogueToken = new MockStablecoin("Rogue", "ROGUE");

        registry = new PaacoHandleRegistry();
        payLinks = new PaacoPayLinks(address(usdc), address(eurc));
        router = new PaacoRouter(address(registry), address(usdc), address(eurc));

        usdc.mint(alice, 10_000e6);
        usdc.mint(bob, 10_000e6);
        eurc.mint(alice, 10_000e6);
        eurc.mint(bob, 10_000e6);
    }

    /*//////////////////////////////////////////////////////////////
                        PAACO HANDLE REGISTRY
    //////////////////////////////////////////////////////////////*/

    function test_claimResolveAndReverseLookup() public {
        assertTrue(registry.isAvailable("alice_01"));

        vm.prank(alice);
        registry.claimHandle("alice_01");

        assertEq(registry.resolve("alice_01"), alice);
        assertEq(registry.resolveHash(keccak256("alice_01")), alice);
        assertEq(registry.handleOf(alice), "alice_01");
        assertFalse(registry.isAvailable("alice_01"));
    }

    function test_claimNewHandleReleasesOldHandle() public {
        vm.startPrank(alice);
        registry.claimHandle("alice");
        registry.claimHandle("alice_v2");
        vm.stopPrank();

        assertEq(registry.resolve("alice"), address(0));
        assertTrue(registry.isAvailable("alice"));
        assertEq(registry.resolve("alice_v2"), alice);
        assertEq(registry.handleOf(alice), "alice_v2");
    }

    function test_cannotClaimTakenHandle() public {
        vm.prank(alice);
        registry.claimHandle("paaco");

        vm.prank(bob);
        vm.expectRevert(PaacoHandleRegistry.HandleAlreadyTaken.selector);
        registry.claimHandle("paaco");
    }

    function test_releaseAndTransferHandle() public {
        vm.prank(alice);
        registry.claimHandle("david");

        vm.prank(alice);
        registry.transferHandle(bob);

        assertEq(registry.resolve("david"), bob);
        assertEq(registry.handleOf(alice), "");
        assertEq(registry.handleOf(bob), "david");

        vm.prank(bob);
        registry.releaseHandle();

        assertEq(registry.resolve("david"), address(0));
        assertEq(registry.handleOf(bob), "");
    }

    function test_invalidHandleValidation() public {
        string[9] memory badHandles = [
            "ab", // too short
            "abcdefghijklmnopqrstuvwxy", // 25 chars (too long)
            "Alice", // uppercase
            "_alice", // leading underscore
            "alice_", // trailing underscore
            "ali__ce", // double underscore
            "ali-ce", // hyphen
            "ali ce", // space
            "@alice" // at-sign
        ];

        for (uint256 i = 0; i < badHandles.length; i++) {
            assertFalse(registry.isValidHandle(badHandles[i]));
            vm.prank(alice);
            vm.expectRevert(PaacoHandleRegistry.InvalidHandle.selector);
            registry.claimHandle(badHandles[i]);
        }
    }

    /*//////////////////////////////////////////////////////////////
                            PAACO PAY LINKS
    //////////////////////////////////////////////////////////////*/

    function test_createAndFulfillUsdcRequest() public {
        vm.prank(alice);
        bytes32 reqId = payLinks.createRequest(address(usdc), 250e6, uint64(block.timestamp + 1 days), "Dinner split");

        assertTrue(payLinks.isPayable(reqId));

        uint256 aliceBefore = usdc.balanceOf(alice);
        uint256 bobBefore = usdc.balanceOf(bob);

        vm.startPrank(bob);
        usdc.approve(address(payLinks), 250e6);
        payLinks.fulfillRequest(reqId);
        vm.stopPrank();

        assertEq(usdc.balanceOf(alice), aliceBefore + 250e6);
        assertEq(usdc.balanceOf(bob), bobBefore - 250e6);
        assertEq(usdc.balanceOf(address(payLinks)), 0);
        assertFalse(payLinks.isPayable(reqId));

        PaacoPayLinks.PaymentRequest memory req = payLinks.getRequest(reqId);
        assertEq(uint8(req.status), uint8(PaacoPayLinks.Status.Paid));
        assertEq(req.payer, bob);

        // Cannot double-pay
        vm.startPrank(carol);
        usdc.mint(carol, 250e6);
        usdc.approve(address(payLinks), 250e6);
        vm.expectRevert(PaacoPayLinks.RequestNotOpen.selector);
        payLinks.fulfillRequest(reqId);
        vm.stopPrank();
    }

    function test_expiredAndCancelledRequestsRevert() public {
        vm.prank(alice);
        bytes32 expId = payLinks.createRequest(address(eurc), 50e6, uint64(block.timestamp + 1 hours), "Invoice");

        vm.warp(block.timestamp + 2 hours);
        assertFalse(payLinks.isPayable(expId));

        vm.startPrank(bob);
        eurc.approve(address(payLinks), 50e6);
        vm.expectRevert(PaacoPayLinks.RequestExpired.selector);
        payLinks.fulfillRequest(expId);
        vm.stopPrank();

        vm.prank(alice);
        bytes32 cancelId = payLinks.createRequest(address(usdc), 10e6, 0, "Coffee");

        vm.prank(bob);
        vm.expectRevert(PaacoPayLinks.NotRequestRecipient.selector);
        payLinks.cancelRequest(cancelId);

        vm.prank(alice);
        payLinks.cancelRequest(cancelId);
        assertFalse(payLinks.isPayable(cancelId));
    }

    function test_rejectUnsupportedTokenAndSelfPay() public {
        vm.prank(alice);
        vm.expectRevert(PaacoPayLinks.UnsupportedToken.selector);
        payLinks.createRequest(address(rogueToken), 10e6, 0, "Bad token");

        vm.prank(alice);
        bytes32 reqId = payLinks.createRequest(address(usdc), 10e6, 0, "Self");

        vm.startPrank(alice);
        usdc.approve(address(payLinks), 10e6);
        vm.expectRevert(PaacoPayLinks.CannotPaySelf.selector);
        payLinks.fulfillRequest(reqId);
        vm.stopPrank();
    }

    /*//////////////////////////////////////////////////////////////
                              PAACO ROUTER
    //////////////////////////////////////////////////////////////*/

    function test_payAndPayByHandle() public {
        vm.prank(bob);
        registry.claimHandle("bob_arc");

        vm.startPrank(alice);
        usdc.approve(address(router), 500e6);
        router.pay(address(usdc), carol, 100e6, "Rent");
        address resolved = router.payByHandle(address(usdc), "bob_arc", 400e6, "Invoice #42");
        vm.stopPrank();

        assertEq(resolved, bob);
        assertEq(usdc.balanceOf(carol), 100e6);
        assertEq(usdc.balanceOf(bob), 10_400e6);
        assertEq(usdc.balanceOf(address(router)), 0);
    }

    function test_payByUnknownHandleReverts() public {
        vm.startPrank(alice);
        usdc.approve(address(router), 10e6);
        vm.expectRevert(PaacoRouter.HandleNotFound.selector);
        router.payByHandle(address(usdc), "nobody", 10e6, "Test");
        vm.stopPrank();
    }

    function test_batchPayAndBatchPayByHandles() public {
        vm.prank(bob);
        registry.claimHandle("bob");
        vm.prank(carol);
        registry.claimHandle("carol");

        address[] memory recipients = new address[](2);
        recipients[0] = bob;
        recipients[1] = carol;

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 60e6;
        amounts[1] = 40e6;

        vm.startPrank(alice);
        usdc.approve(address(router), 100e6);
        uint256 total1 = router.batchPay(address(usdc), recipients, amounts, "Team split");
        vm.stopPrank();

        assertEq(total1, 100e6);
        assertEq(usdc.balanceOf(bob), 10_060e6);
        assertEq(usdc.balanceOf(carol), 40e6);

        string[] memory handles = new string[](2);
        handles[0] = "bob";
        handles[1] = "carol";

        vm.startPrank(alice);
        eurc.approve(address(router), 100e6);
        uint256 total2 = router.batchPayByHandles(address(eurc), handles, amounts, "EURC split");
        vm.stopPrank();

        assertEq(total2, 100e6);
        assertEq(eurc.balanceOf(bob), 10_060e6);
        assertEq(eurc.balanceOf(carol), 40e6);
        assertEq(eurc.balanceOf(address(router)), 0);
    }
}
