// Makes tasks with the same key wait for each other. Without this, two uploads of
// the same file at the same moment could delete each other's chunks.
export function createLock() {
    const lastTasks = new Map(); // key -> the most recent task's promise

    return async function runInTurn(key, task) {
        const previous = lastTasks.get(key) ?? Promise.resolve();
        const current = previous.catch(() => {}).then(task); // run even if the previous task failed
        lastTasks.set(key, current);

        try {
            return await current;
        } finally {
            const isLast = lastTasks.get(key) === current;
            if (isLast) lastTasks.delete(key);
        }
    };
}
