"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import styles from "../../therapy-history.module.css";

export default function SessionInformationButton({ panelId, label }: { panelId: string; label: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <button
      type="button"
      className={styles.sessionToggle}
      aria-controls={panelId}
      aria-expanded={expanded}
      onClick={() => setExpanded(value => !value)}
    >
      {label}<ChevronDown size={14} aria-hidden="true" />
    </button>
  );
}
