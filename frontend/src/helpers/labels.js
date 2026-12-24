// The words and icons for each kind of record, in one place.
export const statusLabels = { open: 'Open', investigating: 'Investigating', resolved: 'Resolved' };

export const severityLabels = { 1: 'People can’t use it', 2: 'Works, but badly', 3: 'Minor, can wait' };

export const changeTypeLabels = { deploy: 'Deploy', config: 'Config', migration: 'Migration' };

const changePhrases = { deploy: 'Deploy to', config: 'Config change on', migration: 'Migration on' };

// "Deploy to Room Search"
export function changePhrase(change) {
  return `${changePhrases[change.type]} ${change.service.name}`;
}

// "Room Search deploy, Daniel Reyes"
export function changeSummary(change) {
  return `${change.service.name} ${change.type}, ${change.createdBy.name}`;
}
