// Retorna NaN para impedir que identificadores vazios virem zero ou novas inclusões.
export function parseCadastroId(value: unknown) {
	const text = String(value ?? "");
	const result = Number(text);
	return /^\d+$/.test(text) && Number.isSafeInteger(result) && result > 0 ? result : NaN;
}

export function parseCadastroDecimal(value: unknown, decimalPlaces = 2) {
	const text = String(value ?? "").trim();
	if (!text) return 0;
	// Aceita ponto decimal, vírgula decimal e agrupamento brasileiro com vírgula.
	const plain = new RegExp(`^\\d+(?:[.,]\\d{1,${decimalPlaces}})?$`);
	const grouped = new RegExp(`^\\d{1,3}(?:\\.\\d{3})+,\\d{1,${decimalPlaces}}$`);
	if (!plain.test(text) && !grouped.test(text)) return NaN;
	const result = Number(text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text);
	return Number.isFinite(result) && result < 1e12 ? result : NaN;
}

export function isValidEmail(value: string) {
	return /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value);
}

export function isValidCalendarDate(value: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
	const date = new Date(`${value}T12:00:00Z`);
	return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidCpf(value: string) {
	const digits = value.trim().replace(/[.-]/g, "");
	if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
	for (const length of [9, 10]) {
		const sum = [...digits.slice(0, length)].reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
		if (((sum * 10) % 11) % 10 !== Number(digits[length])) return false;
	}
	return true;
}
