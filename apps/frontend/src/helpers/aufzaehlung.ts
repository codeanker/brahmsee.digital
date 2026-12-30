/** „A, B und C“ */
export const aufzaehlung = (namen: string[]) =>
  namen.length < 2 ? namen.join('') : `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}`
