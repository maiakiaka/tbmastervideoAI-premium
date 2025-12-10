
import { useState, useCallback } from 'react';

export const useHistoryState = <T>(initialState: T) => {
    const [history, setHistory] = useState<T[]>([initialState]);
    const [currentIndex, setCurrentIndex] = useState(0);

    const currentState = history[currentIndex];

    const setState = useCallback((newState: T | ((prevState: T) => T), replace = false) => {
        const newPresent = newState instanceof Function ? newState(currentState) : newState;

        if (newPresent === currentState && !replace) {
            return;
        }

        if (replace) {
            setHistory([newPresent]);
            setCurrentIndex(0);
            return;
        }

        const newHistory = history.slice(0, currentIndex + 1);
        newHistory.push(newPresent);

        setHistory(newHistory);
        setCurrentIndex(newHistory.length - 1);
    }, [history, currentIndex, currentState]);

    const undo = useCallback(() => {
        if (currentIndex > 0) {
            setCurrentIndex(prevIndex => prevIndex - 1);
        }
    }, [currentIndex]);

    const redo = useCallback(() => {
        if (currentIndex < history.length - 1) {
            setCurrentIndex(prevIndex => prevIndex + 1);
        }
    }, [currentIndex, history.length]);

    const canUndo = currentIndex > 0;
    const canRedo = currentIndex < history.length - 1;

    return [currentState, setState, undo, redo, canUndo, canRedo] as const;
};
