// What is printed on a real cutting mat: angle lines, a protractor, numbers.
const DEGREES = [15, 30, 45, 60, 75, 90];

function Protractor({ x, y, radius }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[1, 0.72, 0.44].map((part) => <path key={part} d={`M${-radius * part} 0A${radius * part} ${radius * part} 0 0 1 0 ${-radius * part}`} />)}
      {DEGREES.map((degree) => {
        const angle = (degree * Math.PI) / 180;
        const dx = -Math.cos(angle) * radius;
        const dy = -Math.sin(angle) * radius;
        return (
          <g key={degree}>
            <path d={`M0 0L${dx} ${dy}`} />
            <text x={dx * 1.06} y={dy * 1.06}>{degree}°</text>
          </g>
        );
      })}
    </g>
  );
}

export function MatPrint({ width, height }) {
  const numbers = Array.from({ length: Math.floor(width / 120) }, (_, i) => i + 1);
  return (
    <svg className="mat-print" width={width} height={height} aria-hidden="true">
      <rect x="18" y="18" width={width - 36} height={height - 36} rx="10" />
      <path d={`M${width * 0.18} ${height - 18}L${width * 0.18 + height - 36} 18M${width * 0.62} ${height - 18}L${width * 0.62 + (height - 36) * 0.577} 18M${width * 0.5} 18L${width * 0.5 + (height - 36) * 0.577} ${height - 18}`} />
      <Protractor x={width * 0.355} y={height * 0.5} radius={height * 0.2} />
      <Protractor x={width - 60} y={height - 60} radius={height * 0.17} />
      {numbers.map((n) => <text key={n} x={n * 120} y="12">{n}</text>)}
    </svg>
  );
}
