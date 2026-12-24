let lastWork = Promise.resolve();

// Runs one piece of work at a time, in the order it was asked for, and gives back its result.
// Work that reads, checks and then writes goes in here, so nothing changes between the steps.
// It only works while there is one server process.
export function oneAtATime(work) {
  const result = lastWork.then(work);
  lastWork = result.catch(() => {}); // the caller gets the error; the next work still runs
  return result;
}
