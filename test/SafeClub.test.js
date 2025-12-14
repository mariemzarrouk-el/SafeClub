const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SafeClub - Tests Finaux et Corrigés", function () {
    let owner, member1, member2, member3, nonMember, recipient;

    before(async function () {
        [owner, member1, member2, member3, nonMember, recipient] = await ethers.getSigners();
    });

    // On déploie un contrat neuf pour chaque test pour l'isolation
    beforeEach(async function () {
        const SafeClub = await ethers.getContractFactory("SafeClub");
        const safeClub = await SafeClub.deploy(2);
        await safeClub.deployed();
        // On attache le contrat à l'objet `this` pour y accéder dans les tests
        this.safeClub = safeClub;
    });

    it("Le propriétaire (owner) devrait pouvoir ajouter un membre", async function () {
        await this.safeClub.addMember(member1.address);
        expect(await this.safeClub.isMember(member1.address)).to.equal(true);
    });

    it("Un non-propriétaire ne devrait PAS pouvoir ajouter un membre", async function () {
        await expect(
            this.safeClub.connect(member1).addMember(member2.address)
        ).to.be.revertedWith("OwnableUnauthorizedAccount");
    });

    it("Le contrat devrait pouvoir recevoir des ETH", async function () {
        await owner.sendTransaction({ to: this.safeClub.address, value: ethers.utils.parseEther("1.0") });
        expect(await this.safeClub.getBalance()).to.equal(ethers.utils.parseEther("1.0"));
    });

    it("Un membre devrait pouvoir créer une proposition", async function () {
        await this.safeClub.addMember(member1.address);
        await owner.sendTransaction({ to: this.safeClub.address, value: ethers.utils.parseEther("1.0") });

        await expect(
            this.safeClub.connect(member1).createProposal(
                recipient.address,
                ethers.utils.parseEther("0.1"),
                "Test payment",
                604800
            )
        ).to.emit(this.safeClub, "ProposalCreated");
    });

    it("Un non-membre ne devrait PAS pouvoir créer une proposition", async function () {
        await expect(
            this.safeClub.connect(nonMember).createProposal(
                recipient.address,
                ethers.utils.parseEther("0.1"),
                "Test payment",
                604800
            )
        ).to.be.revertedWith("SafeClub: Only members can create proposals");
    });

    it("Un membre devrait pouvoir voter 'Pour'", async function () {
        await this.safeClub.addMember(member1.address);
        await owner.sendTransaction({ to: this.safeClub.address, value: ethers.utils.parseEther("1.0") });
        await this.safeClub.connect(member1).createProposal(recipient.address, ethers.utils.parseEther("0.5"), "Payment", 604800);

        await expect(this.safeClub.connect(member1).vote(0, true))
            .to.emit(this.safeClub, "VoteCast").withArgs(0, member1.address, true);
    });

    it("Une proposition devrait être exécutée avec succès si elle a assez de votes", async function () {
        await this.safeClub.addMember(member1.address);
        await this.safeClub.addMember(member2.address);
        await owner.sendTransaction({ to: this.safeClub.address, value: ethers.utils.parseEther("1.0") });
        await this.safeClub.connect(member1).createProposal(recipient.address, ethers.utils.parseEther("0.5"), "Payment", 604800);

        await this.safeClub.connect(member1).vote(0, true);
        await this.safeClub.connect(member2).vote(0, true);

        await ethers.provider.send("evm_increaseTime", [604800 * 2]);
        await ethers.provider.send("evm_mine");

        const initialBalance = await ethers.provider.getBalance(recipient.address);
        await this.safeClub.executeProposal(0);
        const finalBalance = await ethers.provider.getBalance(recipient.address);

        expect(finalBalance).to.equal(initialBalance.add(ethers.utils.parseEther("0.5")));
    });

    it("Le propriétaire devrait pouvoir changer le nombre de votes requis", async function () {
        await this.safeClub.setRequiredVotes(5);
        expect(await this.safeClub.requiredVotes()).to.equal(5);
    });

    it("Le contrat devrait maintenir une liste correcte des membres", async function () {
        // Add member 1
        await this.safeClub.addMember(member1.address);
        expect(await this.safeClub.memberList(0)).to.equal(member1.address);

        // Add member 2
        await this.safeClub.addMember(member2.address);

        // Remove member 1
        await this.safeClub.removeMember(member1.address);

        // Check member 1 is gone
        expect(await this.safeClub.isMember(member1.address)).to.equal(false);

        // Check member 2 moved to index 0 (swap and pop)
        expect(await this.safeClub.memberList(0)).to.equal(member2.address);
    });
});