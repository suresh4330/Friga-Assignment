// A person's initials in a circle. Their full name is always next to it or in the title.
export default function Avatar({ name, size = 24 }) {
  // Each word as a list of characters, because an emoji counts as two in a plain string.
  const words = name.split(/\s+/).map((word) => [...word]);
  const initials = words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0].slice(0, 2).join('');
  return (
    <span className="avatar" style={{ '--size': `${size}px` }} title={name} aria-hidden="true">
      {initials.toUpperCase()}
    </span>
  );
}
