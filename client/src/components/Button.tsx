import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary';

export interface ButtonProps {
	children: React.ReactNode;
	onClick?: () => void;
	variant?: ButtonVariant;
	disabled?: boolean;
	type?: 'button' | 'submit' | 'reset';
}

export function Button({
	children,
	onClick,
	variant = 'primary',
	disabled = false,
	type = 'button',
}: ButtonProps) {
	const className = variant === 'primary' ? styles.primary : styles.secondary;

	return (
		<button
			className={className}
			onClick={onClick}
			disabled={disabled}
			type={type}
		>
			{children}
		</button>
	);
}
