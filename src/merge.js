export function mergeVotes(existing, incoming, voter) {
  const votes = existing.slice();
  for (const vote of incoming) {
    const at = votes.findIndex((v) => v.id === vote.id && v.voter === voter);
    const empty = vote.rating === null && !vote.comment;
    if (at >= 0 && empty) votes.splice(at, 1);
    else if (at >= 0) votes[at] = { ...votes[at], rating: vote.rating, comment: vote.comment };
    else if (!empty) votes.push({ id: vote.id, voter, rating: vote.rating, comment: vote.comment });
  }
  return votes;
}
