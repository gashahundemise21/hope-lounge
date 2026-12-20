import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { subscribeServerWake } from '../serverWake';

// Explains the cold-start delay of the free API host instead of leaving a blank wait.
const ServerWakeNotice = () => {
    const [slow, setSlow] = useState(false);
    useEffect(() => subscribeServerWake(setSlow), []);
    if (!slow) return null;
    return (
        <div role="status" className="fixed bottom-6 left-1/2 z-[200] w-[min(92vw,420px)] -translate-x-1/2 rounded-2xl bg-gray-900 px-5 py-4 text-white shadow-2xl">
            <p className="flex items-center gap-3 text-sm font-bold">
                <Loader2 size={18} className="animate-spin text-[#E89315]" /> Waking up the server…
            </p>
            <p className="mt-1 pl-[30px] text-xs text-gray-300">
                This demo runs on free hosting that sleeps when idle. The first load can take up to 30 seconds.
            </p>
        </div>
    );
};

export default ServerWakeNotice;
