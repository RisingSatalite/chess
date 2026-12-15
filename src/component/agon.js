'use client';

import { useState } from "react";

const BOARD_RADIUS = 5;
const DIRECTIONS = [
	[1, 0],
	[1, -1],
	[0, -1],
	[-1, 0],
	[-1, 1],
	[0, 1],
];
const THRONE_NEIGHBORS = DIRECTIONS.map(([q, r]) => `${q},${r}`);

const getRing = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
const getKey = (q, r) => `${q},${r}`;

const createBoardCoordinates = () => {
	const cells = [];
	for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q += 1) {
		for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r += 1) {
			if (getRing(q, r) <= BOARD_RADIUS) cells.push({ q, r });
		}
	}
	return cells;
};

const boardCoordinates = createBoardCoordinates();
const outerRing = boardCoordinates
	.filter(({ q, r }) => getRing(q, r) === BOARD_RADIUS)
	.sort((first, second) => {
		const firstAngle = Math.atan2(1.5 * first.r, Math.sqrt(3) * (first.q + first.r / 2));
		const secondAngle = Math.atan2(1.5 * second.r, Math.sqrt(3) * (second.q + second.r / 2));
		return firstAngle - secondAngle;
	});

const getCornerIndex = (angle) => {
	// Hex corners lie at maximum distance from the center: q^2 + q*r + r^2 === BOARD_RADIUS^2
	const cornerDistanceSq = BOARD_RADIUS * BOARD_RADIUS;
	let bestIndex = 0;
	let smallestDifference = Infinity;

	outerRing.forEach(({ q, r }, index) => {
		const isCorner = q * q + q * r + r * r === cornerDistanceSq;
		if (!isCorner) return;

		const current = Math.atan2(1.5 * r, Math.sqrt(3) * (q + r / 2));
		const difference = Math.abs(Math.atan2(Math.sin(current - angle), Math.cos(current - angle)));
		if (difference < smallestDifference) {
			bestIndex = index;
			smallestDifference = difference;
		}
	});

	return bestIndex;
};

const wrapIndex = (index) => ((index % outerRing.length) + outerRing.length) % outerRing.length;

const createPieces = () => {
	// Opposite corners on pointy-top hexes sit at -PI / 3 (top-right) and 2 * PI / 3 (bottom-left)
	const redQueenIndex = getCornerIndex(-Math.PI / 3);
	const blueQueenIndex = getCornerIndex((2 * Math.PI) / 3);

	const players = [
		{ color: "red", opponent: "blue", queenIndex: redQueenIndex },
		{ color: "blue", opponent: "red", queenIndex: blueQueenIndex },
	];

	return players.flatMap(({ color, opponent, queenIndex }) => {
		// Offsets from the queen's corner along the outer ring:
		// 0: queen
		// +/-2: enemy guard (2 squares away on both sides)
		// +/-4: allied guard (2 squares farther on both sides)
		// +/-6: enemy guard (2 squares farther on both sides)
		const placements = [
			{ offset: 0, owner: color, type: "queen" },
			{ offset: -2, owner: opponent, type: "guard" },
			{ offset: 2, owner: opponent, type: "guard" },
			{ offset: -4, owner: color, type: "guard" },
			{ offset: 4, owner: color, type: "guard" },
			{ offset: -6, owner: opponent, type: "guard" },
			{ offset: 6, owner: opponent, type: "guard" },
		];

		return placements.map(({ offset, owner, type }, index) => {
			const { q, r } = outerRing[wrapIndex(queenIndex + offset)];
			return {
				id: `${owner}-from-${color}-${index}`,
				color: owner,
				type,
				q,
				r,
				home: { q, r },
				defeated: false,
			};
		});
	});
};

const isPincerLocation = (q, r, color, pieces, movingPieceId) => {
	const occupied = new Map(
		pieces
			.filter(({ id }) => id !== movingPieceId)
			.map((piece) => [getKey(piece.q, piece.r), piece]),
	);
	return DIRECTIONS.some(([dq, dr]) => {
		const before = occupied.get(getKey(q - dq, r - dr));
		const after = occupied.get(getKey(q + dq, r + dr));
		return Boolean(before && after && before.color !== color && after.color !== color);
	});
};

const getAvailableCells = (piece, pieces) => {
	const occupied = new Set(pieces.map(({ q, r }) => getKey(q, r)));
	const destinations = piece.type === "guard" ? outerRing : boardCoordinates;
	return destinations.filter(({ q, r }) =>
		!occupied.has(getKey(q, r))
		&& !isPincerLocation(q, r, piece.color, pieces, piece.id),
	);
};

const getLegalDestinations = (piece, pieces) => {
	const occupied = new Set(pieces.map(({ q, r }) => getKey(q, r)));
	return DIRECTIONS
		.map(([dq, dr]) => ({ q: piece.q + dq, r: piece.r + dr }))
		.filter(({ q, r }) =>
			getRing(q, r) <= getRing(piece.q, piece.r)
			&& !occupied.has(getKey(q, r))
			&& (piece.type !== "guard" || getRing(q, r) !== 0)
			&& !isPincerLocation(q, r, piece.color, pieces, piece.id),
		);
};

const hasAnyMove = (color, pieces) => {
	const defeatedPieces = pieces.filter((piece) => piece.color === color && piece.defeated);
	if (defeatedPieces.length > 0) {
		return defeatedPieces.some((piece) => getAvailableCells(piece, pieces).length > 0);
	}
	return pieces.some(
		(piece) => piece.color === color && getLegalDestinations(piece, pieces).length > 0,
	);
};

const getPinceredGuards = (pieces, attacker) => {
	const occupied = new Map(pieces.map((piece) => [getKey(piece.q, piece.r), piece]));
	return pieces.filter((piece) => {
		if (piece.defeated || piece.type !== "guard" || piece.color === attacker.color) return false;
		return DIRECTIONS.some(([dq, dr]) => {
			const before = occupied.get(getKey(piece.q - dq, piece.r - dr));
			const after = occupied.get(getKey(piece.q + dq, piece.r + dr));
			return before?.color === attacker.color && after?.color === attacker.color;
		});
	});
};

const getWinner = (pieces) => {
	for (const color of ["red", "blue"]) {
		const queenAtThrone = pieces.some(
			(piece) => piece.color === color && !piece.defeated && piece.type === "queen" && piece.q === 0 && piece.r === 0,
		);
		const throneIsGuarded = THRONE_NEIGHBORS.every((key) => {
			const guard = pieces.find((piece) => getKey(piece.q, piece.r) === key);
			return guard?.color === color && !guard.defeated && guard.type === "guard";
		});
		if (queenAtThrone && throneIsGuarded) return color;
	}
	return null;
};

const applyThroneTrap = (pieces) => {
	let updated = pieces;
	let trappedCount = 0;
	for (const color of ["red", "blue"]) {
		const queenAtThrone = updated.some(
			(piece) => piece.color === color && !piece.defeated && piece.type === "queen" && piece.q === 0 && piece.r === 0,
		);
		const guardsAroundThrone = THRONE_NEIGHBORS.map((key) =>
			updated.find((piece) => getKey(piece.q, piece.r) === key),
		);
		if (!queenAtThrone && guardsAroundThrone.every((piece) =>
			piece?.color === color && !piece.defeated && piece.type === "guard")) {
			const trappedIds = new Set(guardsAroundThrone.map(({ id }) => id));
			updated = updated.map((piece) =>
				trappedIds.has(piece.id) ? { ...piece, defeated: true } : piece,
			);
			trappedCount += trappedIds.size;
		}
	}
	return { pieces: updated, trappedCount };
};

const describePiece = (piece) => `${piece.color === "red" ? "Red" : "Blue"} ${piece.type}`;

export default function Agon() {
	const [pieces, setPieces] = useState(createPieces);
	const [turn, setTurn] = useState("red");
	const [selectedId, setSelectedId] = useState(null);
	const [winner, setWinner] = useState(null);
	const [feedback, setFeedback] = useState("Red moves first");
	const [history, setHistory] = useState([]);
	const selectedPiece = pieces.find(({ id }) => id === selectedId);
	const defeatedPieces = pieces.filter((piece) => piece.color === turn && piece.defeated);
	const legalDestinations = selectedPiece
		? selectedPiece.defeated
			? getAvailableCells(selectedPiece, pieces)
			: defeatedPieces.length > 0
				? []
				: getLegalDestinations(selectedPiece, pieces)
		: [];
	const legalKeys = new Set(legalDestinations.map(({ q, r }) => getKey(q, r)));
	const pieceAt = new Map(pieces.map((piece) => [getKey(piece.q, piece.r), piece]));

	const startNewGame = () => {
		setPieces(createPieces());
		setTurn("red");
		setSelectedId(null);
		setWinner(null);
		setFeedback("Red moves first");
		setHistory([]);
	};

	const selectCell = (q, r) => {
		if (winner) return;
		const key = getKey(q, r);
		if (legalKeys.has(key)) {
			const movingPiece = selectedPiece;
			let updated = pieces.map((piece) =>
				piece.id === movingPiece.id ? { ...piece, q, r, defeated: false } : piece,
			);
			const pincered = getPinceredGuards(updated, movingPiece);
			const pinceredIds = new Set(pincered.map(({ id }) => id));
			updated = updated.map((piece) =>
				pinceredIds.has(piece.id) ? { ...piece, defeated: true } : piece,
			);
			const trapResult = applyThroneTrap(updated);
			updated = trapResult.pieces;
			const defeatedCount = pincered.length + trapResult.trappedCount;

			const winningColor = getWinner(updated);
			const moveNumber = history.length + 1;
			const moveText = `${moveNumber}. ${describePiece(movingPiece)} ${movingPiece.defeated ? "recovered to" : "to"} ${getRing(q, r) === 0 ? "the throne" : `ring ${getRing(q, r)}`}`;
			const nextTurn = turn === "red" ? "blue" : "red";
			setPieces(updated);
			setTurn(nextTurn);
			setSelectedId(null);
			setWinner(winningColor);
			setHistory((current) => [...current, moveText]);
			setFeedback(
				winningColor
					? `${winningColor === "red" ? "Red" : "Blue"} wins: the queen holds the throne`
					: `${movingPiece.defeated ? `${describePiece(movingPiece)} recovered; ` : ""}${defeatedCount ? `${defeatedCount} guard${defeatedCount === 1 ? "" : "s"} defeated; ` : ""}${nextTurn === "red" ? "Red" : "Blue"} to play`,
			);
			return;
		}

		const piece = pieceAt.get(key);
		if (piece?.color === turn) {
			if (defeatedPieces.length > 0 && !piece.defeated) {
				setSelectedId(null);
				setFeedback("Recover a defeated piece before making another move");
			} else {
				setSelectedId(piece.id);
				setFeedback(piece.defeated ? `${describePiece(piece)} must be recovered` : `${describePiece(piece)} selected`);
			}
		} else if (selectedId) {
			setSelectedId(null);
			setFeedback("Choose one of the highlighted cells");
		}
	};

	const passTurn = () => {
		if (winner || hasAnyMove(turn, pieces)) return;
		const nextTurn = turn === "red" ? "blue" : "red";
		setTurn(nextTurn);
		setSelectedId(null);
		setHistory((current) => [...current, `${current.length + 1}. ${turn === "red" ? "Red" : "Blue"} passes`]);
		setFeedback(`${turn === "red" ? "Red" : "Blue"} has no legal move; ${nextTurn === "red" ? "Red" : "Blue"} to play`);
	};

	return (
		<main className="xiangqi-shell agon-shell">
			<header className="game-header">
				<div>
					<p className="eyebrow">Two-player strategy game · 1842</p>
					<h1>Agon</h1>
				</div>
				<button className="majorButton agon-new-game" onClick={startNewGame} type="button">New game</button>
			</header>

			<div className="game-layout">
				<section className="board-panel agon-board-panel" aria-label="Agon board">
					<div className={`turn-bar agon-turn-bar${winner ? " agon-turn-bar-won" : ""}`}>
						<span className={`turn-marker ${winner ? winner : turn}`} />
						<div>
							<strong>{winner ? `${winner === "red" ? "Red" : "Blue"} wins` : `${turn === "red" ? "Red" : "Blue"} to play`}</strong>
							<span className="feedback">{feedback}</span>
						</div>
						<span className="status">{winner ? "Game over" : "In play"}</span>
					</div>

					<div className="agon-board-frame">
						<div className="agon-board" role="group" aria-label="91-cell hexagonal board">
							{boardCoordinates.map(({ q, r }) => {
								const ring = getRing(q, r);
								const piece = pieceAt.get(getKey(q, r));
								const isThrone = ring === 0;
								const isSelected = piece?.id === selectedId;
								const isLegal = legalKeys.has(getKey(q, r));
								const label = `${piece ? `${piece.defeated ? "Defeated " : ""}${describePiece(piece)} at` : isThrone ? "Throne" : "Empty cell at"} ring ${ring}, ${q}, ${r}${isSelected ? ", selected" : ""}${isLegal ? piece?.defeated ? ", legal recovery" : ", legal move" : ""}`;
								return (
									<button
										key={getKey(q, r)}
										aria-label={label}
										aria-pressed={isSelected}
										className={`agon-cell${isThrone ? " agon-throne" : ""}${isSelected ? " agon-selected" : ""}${isLegal ? " agon-legal-move" : ""}${piece ? ` agon-cell-${piece.color}` : ""}`}
										onClick={() => selectCell(q, r)}
										style={{
											left: `${50 + (q + r / 2) * 8.2}%`,
											top: `${50 + r * 8.2}%`,
										}}
										type="button"
									>
										{piece && (
											<span className={`agon-piece agon-piece-${piece.color}${piece.type === "queen" ? " agon-piece-queen" : ""}${piece.defeated ? " agon-piece-defeated" : ""}`} aria-hidden="true">
												{piece.defeated ? "!" : piece.type === "queen" ? "Q" : "G"}
											</span>
										)}
										{isThrone && !piece && <span className="agon-throne-mark" aria-hidden="true">♛</span>}
									</button>
								);
							})}
						</div>
					</div>
					<div className="agon-board-legend" aria-label="Player colors">
						<span><i className="agon-legend-dot red" />Red</span>
						<span><i className="agon-legend-dot blue" />Blue</span>
						<button className="go-action go-action-secondary" disabled={winner || hasAnyMove(turn, pieces)} onClick={passTurn} type="button">Pass (no legal move)</button>
					</div>
				</section>

				<aside className="game-sidebar">
					<section className="rules-panel">
						<p className="eyebrow">How to play</p>
						<h2>Race to the throne</h2>
						<p>Move one piece per turn to an adjacent empty cell. Move sideways around the same ring or inward to the next ring; never move outward. Guards cannot enter the throne; only queens can.</p>
						<p>Flank an enemy guard between two of your pieces in a straight line to defeat it. No piece may move into a cell where two opposing pieces already flank it. Queens cannot be defeated.</p>
						<p>A defeated piece stays on its cell. On your turn, recover one before making a regular move: guards return to an empty rim cell, while a queen can return to any empty cell. If you have more defeated pieces, recovery remains mandatory on your next turn.</p>
						<p>Surround the throne with your six guards before your queen arrives, and those guards are defeated in place.</p>
						<p>Win by placing your queen on the throne with all six of your guards on the surrounding cells.</p>
					</section>
					<section className="history-panel">
						<div className="history-heading">
							<h2>Moves</h2>
							<span>{history.length}</span>
						</div>
						{history.length === 0 ? (
							<p className="empty-history">The first move is yours.</p>
						) : (
							<ol className="move-list agon-move-list">
								{history.slice(-12).map((move, index) => <li key={`${move}-${index}`}>{move}</li>)}
							</ol>
						)}
					</section>
				</aside>
			</div>
		</main>
	);
}
