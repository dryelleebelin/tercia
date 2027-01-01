/** Devolve a vez ao navegador, para a página responder enquanto a cena é montada. */
export const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
