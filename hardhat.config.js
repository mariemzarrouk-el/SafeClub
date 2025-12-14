require("@nomiclabs/hardhat-ethers");
require("@nomiclabs/hardhat-waffle"); // <-- AJOUTEZ CETTE LIGNE
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.20",
  networks: {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL,
      accounts: [process.env.SEPOLIA_PRIVATE_KEY],
    },
  },
};