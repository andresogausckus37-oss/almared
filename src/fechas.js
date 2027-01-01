const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export function fechaLinda(valor) {
  if (!valor) return ''
  const texto = String(valor).slice(0, 10)
  const partes = texto.split('-')
  if (partes.length !== 3) return String(valor)
  const [anio, mes, dia] = partes.map(Number)
  if (!anio || !mes || !dia || mes < 1 || mes > 12) return String(valor)
  return `${dia} ${MESES[mes - 1]} ${anio}`
}
