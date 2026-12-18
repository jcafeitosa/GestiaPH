// Dígito de verificación (DV) del NIT según el algoritmo DIAN de módulo 11. Un NIT se guarda y se envía en
// los documentos sin DV (anexo técnico de factura electrónica v1.9, Resolución 000165 de 2023); el DV se
// calcula a partir de los dígitos y viaja aparte, en el atributo schemeID cuando el tercero es identificado por NIT.
//
// Pesos: 3, 7, 13, 17, 19, 23, 29, 37, 41 aplicados de derecha a izquierda. Las fuentes consultadas confirman
// estos nueve pesos (NITs de hasta 9 dígitos). Los pesos 43 a 71 de la serie extendida no fueron confirmados
// contra la fuente primaria; por eso el cálculo solo se usa para NITs de hasta 9 dígitos hasta que se confirme.

const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41] as const;

/** DV del NIT. Lanza si el valor no son solo dígitos o tiene más de 9 dígitos. */
export function dianCheckDigit(nit: string): number {
	if (!/^\d{1,9}$/.test(nit)) {
		throw new RangeError(
			`dianCheckDigit: NIT must be 1 to 9 digits, got "${nit}"`,
		);
	}
	let sum = 0;
	for (let i = 0; i < nit.length; i++) {
		const digit = Number(nit[nit.length - 1 - i]);
		const weight = WEIGHTS[i];
		if (weight === undefined)
			throw new RangeError("dianCheckDigit: more than 9 digits");
		sum += digit * weight;
	}
	const remainder = sum % 11;
	return remainder > 1 ? 11 - remainder : remainder;
}
