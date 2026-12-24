import { useState } from "react";
import { landingCopy } from "./copy";
import { StoryWindow } from "./story-window";

/** The three steps of the home page on their own, for a page about the data. */
export function StoryDemo() {
  const copy = landingCopy.en;
  const [step, setStep] = useState(0);
  return (
    <div>
      <div
        role="tablist"
        aria-label={copy.hero.stepsLabel}
        className="mb-4 flex flex-wrap gap-2"
      >
        {copy.hero.steps.map((sentence, index) => (
          <button
            key={sentence}
            type="button"
            role="tab"
            id={`story-tab-${index}`}
            aria-selected={index === step}
            aria-controls="story-panel"
            onClick={() => setStep(index)}
            className={`land-focus-light h-11 cursor-pointer rounded-xl px-4 font-medium transition-colors ${index === step ? "bg-mint text-deep" : "bg-deep-2 text-white hover:bg-white/14"}`}
          >
            {sentence.replace(/\.$/, "")}
          </button>
        ))}
      </div>
      <StoryWindow copy={copy} locale="en" step={step} />
    </div>
  );
}
