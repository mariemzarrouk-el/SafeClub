const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("SafeClubModule", (m) => {
    const paramRequiredVotes = m.getParameter("requiredVotes", 2);

    const safeClub = m.contract("SafeClub", [paramRequiredVotes]);

    return { safeClub };
});
