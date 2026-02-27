import { useRef } from "react";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Preset swatches — 16 curated colours covering the full hue range
// ---------------------------------------------------------------------------

const PRESET_COLORS = [
    "#ef4444", // red
    "#f97316", // orange
    "#f59e0b", // amber
    "#eab308", // yellow
    "#84cc16", // lime
    "#22c55e", // green
    "#10b981", // emerald
    "#14b8a6", // teal
    "#06b6d4", // cyan (default)
    "#3b82f6", // blue
    "#6366f1", // indigo
    "#8b5cf6", // violet
    "#a855f7", // purple
    "#ec4899", // pink
    "#64748b", // slate
    "#1e293b" // dark slate
];

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ColorPickerProps {
    value: string;
    onChange: (hex: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ColorPicker({ value, onChange }: ColorPickerProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    const normalised = value.toLowerCase();
    const isPreset = PRESET_COLORS.map((c) => c.toLowerCase()).includes(normalised);

    return (
        <div className="flex flex-col gap-3">
            {/* Preset swatch grid */}
            <div className="grid grid-cols-8 gap-2">
                {PRESET_COLORS.map((color) => {
                    const isSelected = color.toLowerCase() === normalised;
                    return (
                        <button
                            key={color}
                            type="button"
                            title={color}
                            onClick={() => onChange(color)}
                            className={cn(
                                "w-7 h-7 rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                isSelected && "ring-2 ring-ring ring-offset-2 scale-110"
                            )}
                            style={{ backgroundColor: color }}
                        />
                    );
                })}
            </div>

            {/* Custom color row */}
            <div className="flex items-center gap-3">
                {/* Preview circle */}
                <div
                    className={cn(
                        "w-7 h-7 rounded-full shrink-0 border",
                        !isPreset && "ring-2 ring-ring ring-offset-2"
                    )}
                    style={{ backgroundColor: value }}
                />

                {/* Native color input */}
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
                        onClick={() => inputRef.current?.click()}
                    >
                        Custom color
                    </button>
                    <input
                        ref={inputRef}
                        type="color"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        className="sr-only"
                        aria-label="Pick a custom color"
                    />
                    {!isPreset && (
                        <span className="font-mono text-xs text-muted-foreground">{value}</span>
                    )}
                </div>
            </div>
        </div>
    );
}
