const hre = require("hardhat");
const fs = require("fs");

async function main() {
    const [deployer] = await hre.ethers.getSigners();

    console.log("Deploying contracts with the account:", deployer.address);

    const SafeClub = await hre.ethers.getContractFactory("SafeClub");
    const safeClub = await SafeClub.deploy(2); // 2 required votes

    await safeClub.deployed();

    console.log("SafeClub deployed to:", safeClub.address);

    // Optional: Write address to file for frontend to read, or I'll just hardcode it since I'm the agent
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
