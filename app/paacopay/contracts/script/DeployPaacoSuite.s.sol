// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Script, console2 } from "forge-std/Script.sol";
import { PaacoHandleRegistry } from "../PaacoHandleRegistry.sol";
import { PaacoPayLinks } from "../PaacoPayLinks.sol";
import { PaacoRouter } from "../PaacoRouter.sol";

/// @title DeployPaacoSuite
/// @notice Deploys PaacoHandleRegistry, PaacoPayLinks, and PaacoRouter to Arc Testnet.
contract DeployPaacoSuite is Script {
    // Official Arc Testnet ERC-20 token addresses (Chain ID 5042002)
    address internal constant ARC_TESTNET_USDC = 0x3600000000000000000000000000000000000000;
    address internal constant ARC_TESTNET_EURC = 0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a;

    function run()
        external
        returns (PaacoHandleRegistry registry, PaacoPayLinks payLinks, PaacoRouter router)
    {
        vm.startBroadcast();

        registry = new PaacoHandleRegistry();
        payLinks = new PaacoPayLinks(ARC_TESTNET_USDC, ARC_TESTNET_EURC);
        router = new PaacoRouter(address(registry), ARC_TESTNET_USDC, ARC_TESTNET_EURC);

        vm.stopBroadcast();

        console2.log("=== Paaco Pay Arc Testnet Deployment ===");
        console2.log("PaacoHandleRegistry,", address(registry));
        console2.log("PaacoPayLinks,", address(payLinks));
        console2.log("PaacoRouter,", address(router));
    }
}
