// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SafeClub is Ownable, ReentrancyGuard {
    uint256 private _proposalIdCounter;

    struct Proposal {
        uint256 id;
        address recipient;
        uint256 amount;
        string description;
        uint256 deadline;
        uint256 votesFor;
        uint256 votesAgainst;
        bool executed;
        mapping(address => bool) hasVoted;
    }

    mapping(uint256 => Proposal) public proposals;
    mapping(address => bool) public isMember;
    address[] public memberList;
    uint256 public requiredVotes;

    event MemberAdded(address indexed member);
    event MemberRemoved(address indexed member);
    event ProposalCreated(uint256 indexed proposalId, address indexed recipient, uint256 amount, string description);
    event VoteCast(uint256 indexed proposalId, address indexed voter, bool vote);
    event ProposalExecuted(uint256 indexed proposalId);

    constructor(uint256 _requiredVotes) Ownable(msg.sender) {
        requiredVotes = _requiredVotes;
    }

    function addMember(address _member) public onlyOwner {
        require(_member != address(0), "SafeClub: Invalid address");
        require(!isMember[_member], "SafeClub: Address is already a member");
        isMember[_member] = true;
        memberList.push(_member);
        emit MemberAdded(_member);
    }

    function removeMember(address _member) public onlyOwner {
        require(isMember[_member], "SafeClub: Address is not a member");
        isMember[_member] = false;

        for (uint256 i = 0; i < memberList.length; i++) {
            if (memberList[i] == _member) {
                memberList[i] = memberList[memberList.length - 1];
                memberList.pop();
                break;
            }
        }
        
        emit MemberRemoved(_member);
    }

    receive() external payable {}

    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }

    function createProposal(address _recipient, uint256 _amount, string memory _description, uint256 _votingDurationInSeconds) public {
        require(isMember[msg.sender], "SafeClub: Only members can create proposals");
        require(_amount > 0, "SafeClub: Amount must be greater than 0");
        require(address(this).balance >= _amount, "SafeClub: Not enough funds in treasury");

        // CORRECTION : On lit la valeur actuelle AVANT de l'incrémenter
        uint256 newProposalId = _proposalIdCounter;
        _proposalIdCounter++;
        
        Proposal storage newProposal = proposals[newProposalId];
        newProposal.id = newProposalId;
        newProposal.recipient = _recipient;
        newProposal.amount = _amount;
        newProposal.description = _description;
        newProposal.deadline = block.timestamp + _votingDurationInSeconds;

        emit ProposalCreated(newProposalId, _recipient, _amount, _description);
    }

    function vote(uint256 _proposalId, bool _vote) public {
        require(isMember[msg.sender], "SafeClub: Only members can vote");
        Proposal storage p = proposals[_proposalId];
        require(p.deadline > block.timestamp, "SafeClub: Voting period is over");
        require(!p.hasVoted[msg.sender], "SafeClub: You have already voted");

        p.hasVoted[msg.sender] = true;
        if (_vote) {
            p.votesFor++;
        } else {
            p.votesAgainst++;
        }
        emit VoteCast(_proposalId, msg.sender, _vote);
    }

    function setRequiredVotes(uint256 _newRequiredVotes) public onlyOwner {
        require(_newRequiredVotes > 0, "SafeClub: Required votes must be > 0");
        requiredVotes = _newRequiredVotes;
    }

    function executeProposal(uint256 _proposalId) public nonReentrant {
        Proposal storage p = proposals[_proposalId];
        require(!p.executed, "SafeClub: Proposal already executed");
        require(p.deadline < block.timestamp, "SafeClub: Voting period is not over");
        require(p.votesFor >= requiredVotes, "SafeClub: Not enough votes to approve");

        p.executed = true;

        (bool success, ) = p.recipient.call{value: p.amount}("");
        require(success, "SafeClub: Transfer failed");

        emit ProposalExecuted(_proposalId);
    }

    function getHasVoted(uint256 _proposalId, address _voter) public view returns (bool) {
        return proposals[_proposalId].hasVoted[_voter];
    }
}