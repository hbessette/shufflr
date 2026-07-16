import "./LoadingSpinner.css";

interface LoadingSpinnerProps {
  size?: number;
  center?: boolean;
  label?: string;
}

export default function LoadingSpinner({
  size = 24,
  center = false,
  label = "Loading",
}: LoadingSpinnerProps) {
  return (
    <div className={`loading-spinner-wrap${center ? " loading-spinner-wrap--center" : ""}`}>
      <div
        className="loading-spinner"
        style={{ width: size, height: size, borderWidth: Math.max(2, Math.round(size / 10)) }}
        aria-label={label}
        role="status"
      />
    </div>
  );
}
