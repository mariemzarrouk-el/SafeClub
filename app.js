// Address of the deployed contract (To be updated after deployment)
const CONTRACT_ADDRESS = "0x9becA4E685f962f0cF6C9";

// ABI (Application Binary Interface) - Essential for interacting with the contract
const CONTRACT_ABI = [
    "function getBalance() public view returns (uint256)",
    "function addMember(address _member) public",
    "function createProposal(address _recipient, uint256 _amount, string memory _description, uint256 _votingDurationInSeconds) public",
    "function vote(uint256 _proposalId, bool _vote) public",
    "function executeProposal(uint256 _proposalId) public",
    "function proposals(uint256) public view returns (uint256 id, address recipient, uint256 amount, string description, uint256 deadline, uint256 votesFor, uint256 votesAgainst, bool executed)",
    "function isMember(address) public view returns (bool)",
    "function memberList(uint256) public view returns (address)",
    "function getHasVoted(uint256, address) public view returns (bool)",
    "event ProposalCreated(uint256 indexed proposalId, address indexed recipient, uint256 amount, string description)",
    "event VoteCast(uint256 indexed proposalId, address indexed voter, bool vote)",
    "event ProposalExecuted(uint256 indexed proposalId)"
];

document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const connectWalletBtn = document.getElementById('connectWalletBtn');
    const accountAddress = document.getElementById('accountAddress');
    const balanceSpan = document.getElementById('balance');
    const depositBtn = document.getElementById('depositBtn');
    const refreshProposalsBtn = document.getElementById('refreshProposalsBtn');
    const proposalsList = document.getElementById('proposalsList');

    // State
    let provider;
    let signer;
    let contract;
    let currentAccount = null;

    // Functions
    async function connectWallet() {
        if (typeof window.ethereum !== 'undefined') {
            try {
                // Connect to provider
                provider = new ethers.providers.Web3Provider(window.ethereum);

                // Request accounts
                const accounts = await provider.send("eth_requestAccounts", []);

                // Setup signer and contract
                signer = provider.getSigner();
                contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

                handleAccountsChanged(accounts);
            } catch (error) {
                console.error('Error connecting wallet:', error);
                alert('Erreur lors de la connexion au portefeuille: ' + error.message);
            }
        } else {
            alert('Veuillez installer MetaMask pour utiliser cette application.');
        }
    }

    function handleAccountsChanged(accounts) {
        if (accounts.length === 0) {
            currentAccount = null;
            accountAddress.textContent = 'Non connecté';
            connectWalletBtn.textContent = 'Connecter MetaMask';
        } else {
            currentAccount = accounts[0];
            accountAddress.textContent = `Connecté: ${currentAccount.substring(0, 6)}...${currentAccount.substring(38)}`;
            connectWalletBtn.textContent = 'Portefeuille Connecté';
            connectWalletBtn.disabled = true;
            updateBalance();
            refreshProposals();
        }
    }

    async function updateBalance() {
        if (!contract) return;
        try {
            // Get contract balance (ETH in SafeClub)
            const balance = await provider.getBalance(CONTRACT_ADDRESS);
            balanceSpan.textContent = ethers.utils.formatEther(balance);
        } catch (error) {
            console.error("Error fetching balance:", error);
        }
    }

    async function handleDeposit() {
        if (!signer) {
            alert('Veuillez d\'abord connecter votre portefeuille.');
            return;
        }

        const originalText = depositBtn.textContent;
        depositBtn.textContent = 'Transaction...';
        depositBtn.disabled = true;

        try {
            // Send transaction to contract
            const tx = await signer.sendTransaction({
                to: CONTRACT_ADDRESS,
                value: ethers.utils.parseEther("1.0")
            });
            await tx.wait();

            alert('Dépôt de 1 ETH réussi !');
            updateBalance();
        } catch (error) {
            console.error("Deposit error:", error);
            alert("Erreur lors du dépôt.");
        } finally {
            depositBtn.textContent = originalText;
            depositBtn.disabled = false;
        }
    }

    async function refreshProposals() {
        if (!contract) return;

        proposalsList.innerHTML = '<li style="text-align:center; list-style:none;">Chargement...</li>';

        try {
            proposalsList.innerHTML = '';

            // In a real app we would filter events or have a getProposalsCount function
            // Here we check first 5 for demo
            for (let i = 0; i < 5; i++) {
                try {
                    const p = await contract.proposals(i);
                    // Check if proposal exists (non-zero recipient is a good proxy)
                    if (p.recipient === "0x0000000000000000000000000000000000000000") break;

                    // Check if current user has voted
                    let hasVoted = false;
                    if (currentAccount) {
                        try {
                            hasVoted = await contract.getHasVoted(i, currentAccount);
                        } catch (e) { console.warn("Could not check vote status", e); }
                    }

                    const li = document.createElement('li');

                    const deadlineDate = new Date(p.deadline * 1000).toLocaleDateString();
                    const status = p.executed ? '<span style="color:green">[Exécutée]</span>' : (Date.now() / 1000 > p.deadline ? '<span style="color:red">[Terminée]</span>' : '<span style="color:orange">[En cours]</span>');

                    const voteButtons = hasVoted ?
                        `<em>(A voté)</em>` :
                        `<button onclick="window.vote(${i}, true)" style="width:auto; padding:0.3rem 0.8rem; margin-right:0.5rem; background:#10b981;">Pour</button>
                         <button onclick="window.vote(${i}, false)" style="width:auto; padding:0.3rem 0.8rem; background:#ef4444;">Contre</button>`;

                    li.innerHTML = `
                        <strong>#${i} - ${p.description}</strong> ${status}<br>
                        <small>Pour: ${p.votesFor.toString()} | Contre: ${p.votesAgainst.toString()}</small><br>
                        <small>Montant: ${ethers.utils.formatEther(p.amount)} ETH | Fin: ${deadlineDate}</small>
                        <div style="margin-top:0.5rem">
                            ${voteButtons}
                            ${!p.executed && p.votesFor >= 2 ? `<button onclick="window.execute(${i})" style="width:auto; padding:0.3rem 0.8rem; margin-left:0.5rem; background:#3b82f6;">Exécuter</button>` : ''}
                        </div>
                    `;
                    proposalsList.appendChild(li);
                } catch (e) {
                    break;
                }
            }
        } catch (error) {
            console.error("Error fetching proposals:", error);
            proposalsList.innerHTML = '<li style="text-align:center; color:red;">Erreur de chargement</li>';
        }
    }

    // Expose functions for buttons generated in HTML
    window.vote = async (id, support) => {
        if (!contract) return;
        try {
            const tx = await contract.vote(id, support);
            alert("Vote envoyé ! Attente confirmation...");
            await tx.wait();
            alert("A voté !");
            refreshProposals();
        } catch (error) {
            console.error("Vote error:", error);
            alert("Erreur de vote: " + (error.data?.message || error.message));
        }
    };

    window.execute = async (id) => {
        if (!contract) return;
        try {
            const tx = await contract.executeProposal(id);
            alert("Exécution envoyée !");
            await tx.wait();
            alert("Proposition exécutée !");
            refreshProposals();
            updateBalance();
        } catch (error) {
            console.error("Exec error:", error);
            alert("Erreur exécution: " + (error.data?.message || error.message));
        }
    };

    // Admin Functions
    async function handleAddMember() {
        if (!checkConnection()) return;
        const address = document.getElementById('newMemberAddress').value;
        if (!ethers.utils.isAddress(address)) {
            alert("Adresse invalide");
            return;
        }
        try {
            const tx = await contract.addMember(address);
            alert("Ajout membre envoyé...");
            await tx.wait();
            alert("Membre ajouté !");
            refreshMembers();
        } catch (error) {
            console.error(error);
            alert("Erreur: " + (error.data?.message || error.message));
        }
    }

    async function handleRemoveMember() {
        if (!checkConnection()) return;
        const address = document.getElementById('newMemberAddress').value;
        if (!ethers.utils.isAddress(address)) {
            alert("Adresse invalide");
            return;
        }
        try {
            const tx = await contract.removeMember(address);
            alert("Suppression membre envoyée...");
            await tx.wait();
            alert("Membre retiré !");
            refreshMembers();
        } catch (error) {
            console.error(error);
            alert("Erreur: " + (error.data?.message || error.message));
        }
    }

    async function refreshMembers() {
        if (!contract) return;
        const membersList = document.getElementById('membersList');
        membersList.innerHTML = '<li>Chargement...</li>';

        try {
            membersList.innerHTML = '';
            let index = 0;
            while (true) {
                try {
                    const memberAddr = await contract.memberList(index);
                    const li = document.createElement('li');
                    li.textContent = memberAddr;
                    membersList.appendChild(li);
                    index++;
                } catch (e) {
                    break; // End of array
                }
            }
        } catch (error) {
            console.error("Error fetching members:", error);
        }
    }

    function checkConnection() {
        if (!contract) {
            alert("Connectez d'abord le portefeuille");
            return false;
        }
        return true;
    }

    async function handleCreateProposal() {
        if (!checkConnection()) return;

        const recipient = document.getElementById('propRecipient').value;
        const amountStr = document.getElementById('propAmount').value;
        const description = document.getElementById('propDesc').value;
        const durationStr = document.getElementById('propDuration').value;

        if (!ethers.utils.isAddress(recipient)) {
            alert("Adresse invalide");
            return;
        }
        if (!amountStr || parseFloat(amountStr) <= 0) {
            alert("Montant invalide");
            return;
        }
        if (!description) {
            alert("Description requise");
            return;
        }
        if (!durationStr || parseInt(durationStr) <= 0) {
            alert("Durée invalide");
            return;
        }

        const amountWei = ethers.utils.parseEther(amountStr);
        const durationSec = parseInt(durationStr);

        try {
            const tx = await contract.createProposal(recipient, amountWei, description, durationSec);
            alert("Création envoyée...");
            await tx.wait();
            alert("Proposition créée !");
            refreshProposals();
        } catch (error) {
            console.error(error);
            alert("Erreur: " + (error.data?.message || error.message));
        }
    }

    // Event Listeners
    connectWalletBtn.addEventListener('click', connectWallet);
    depositBtn.addEventListener('click', handleDeposit);
    document.getElementById('createProposalBtn').addEventListener('click', handleCreateProposal);
    refreshProposalsBtn.addEventListener('click', refreshProposals);

    // Admin Listeners
    document.getElementById('addMemberBtn').addEventListener('click', handleAddMember);
    document.getElementById('removeMemberBtn').addEventListener('click', handleRemoveMember);
    document.getElementById('refreshMembersBtn').addEventListener('click', refreshMembers);

    // Auto connect if permissions exist
    if (typeof window.ethereum !== 'undefined') {
        window.ethereum.on('accountsChanged', handleAccountsChanged);
    }
});
