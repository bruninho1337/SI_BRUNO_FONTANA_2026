export function normalizeCnpj(value: string) {
	return value.trim().toUpperCase().replace(/[.\/-]/g, "");
}

export function isValidCnpj(value: string) {
	const cnpj = normalizeCnpj(value);
	if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
	const digit = (base: string) => {
		let sum = 0;
		for (let index = 0; index < base.length; index++) {
			sum += (base.charCodeAt(index) - 48) * (2 + (base.length - 1 - index) % 8);
		}
		const remainder = sum % 11;
		return remainder < 2 ? 0 : 11 - remainder;
	};
	return digit(cnpj.slice(0, 12)) === Number(cnpj[12]) && digit(cnpj.slice(0, 13)) === Number(cnpj[13]);
}

export function formatSupplierCnpj(value: string) {
	return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 14)
		.replace(/^(.{2})(.)/, "$1.$2")
		.replace(/^(.{2})\.(.{3})(.)/, "$1.$2.$3")
		.replace(/^(.{2})\.(.{3})\.(.{3})(.)/, "$1.$2.$3/$4")
		.replace(/^(.{2})\.(.{3})\.(.{3})\/(.{4})(.)/, "$1.$2.$3/$4-$5");
}

export function formatSupplierRegistration(value: string) {
	const text = value.trim().toUpperCase();
	return text && "ISENTO".startsWith(text) ? text : text.replace(/\D/g, "").slice(0, 14);
}
