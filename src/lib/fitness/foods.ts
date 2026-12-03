// Pequena base de alimentos comuns (valores por 100g)
export interface Food {
  nome: string;
  kcal: number;
  prot: number;
  carb: number;
  gord: number;
  fibra: number;
}
export const FOODS: Food[] = [
  // Café da manhã
  { nome: 'Pão francês', kcal: 270, prot: 8, carb: 56, gord: 3, fibra: 2.3 },
  { nome: 'Pão de queijo', kcal: 363, prot: 6.5, carb: 39, gord: 20, fibra: 1 },
  { nome: 'Pão de batata', kcal: 295, prot: 7, carb: 48, gord: 8, fibra: 1.8 },
  { nome: 'Pão integral', kcal: 247, prot: 13, carb: 41, gord: 3.4, fibra: 7 },
  { nome: 'Pão com manteiga da roça', kcal: 340, prot: 8, carb: 50, gord: 12, fibra: 2 },
  { nome: 'Bolo de fubá', kcal: 360, prot: 5, carb: 55, gord: 13, fibra: 1.2 },
  { nome: 'Bolo de cenoura', kcal: 350, prot: 5, carb: 58, gord: 11, fibra: 1 },
  { nome: 'Broa de milho', kcal: 280, prot: 6, carb: 52, gord: 5, fibra: 3 },
  { nome: 'Manteiga', kcal: 717, prot: 0.9, carb: 0.1, gord: 81, fibra: 0 },
  { nome: 'Requeijão cremoso', kcal: 257, prot: 9, carb: 4, gord: 23, fibra: 0 },
  { nome: 'Queijo minas', kcal: 264, prot: 17, carb: 3, gord: 20, fibra: 0 },
  { nome: 'Queijo minas frescal', kcal: 240, prot: 17, carb: 3, gord: 18, fibra: 0 },
  { nome: 'Queijo branco', kcal: 240, prot: 17, carb: 3, gord: 18, fibra: 0 },
  { nome: 'Leite integral', kcal: 61, prot: 3.2, carb: 4.8, gord: 3.3, fibra: 0 },
  { nome: 'Leite desnatado', kcal: 35, prot: 3.4, carb: 5, gord: 0.1, fibra: 0 },
  { nome: 'Café adoçado', kcal: 15, prot: 0.1, carb: 3.5, gord: 0, fibra: 0 },
  { nome: 'Aveia em flocos', kcal: 389, prot: 17, carb: 66, gord: 7, fibra: 10.6 },
  { nome: 'Tapioca pronta', kcal: 240, prot: 0.2, carb: 60, gord: 0, fibra: 0.5 },

  // Almoço / Janta
  { nome: 'Arroz branco cozido', kcal: 130, prot: 2.5, carb: 28, gord: 0.3, fibra: 0.4 },
  { nome: 'Arroz integral cozido', kcal: 124, prot: 2.6, carb: 25.8, gord: 1, fibra: 2.7 },
  { nome: 'Feijão carioca cozido', kcal: 76, prot: 4.8, carb: 13.6, gord: 0.5, fibra: 8.5 },
  { nome: 'Feijão preto cozido', kcal: 77, prot: 4.5, carb: 14, gord: 0.5, fibra: 8.4 },
  { nome: 'Feijão tropeiro', kcal: 215, prot: 11, carb: 25, gord: 8, fibra: 6 },
  { nome: 'Macarrão cozido', kcal: 158, prot: 5.8, carb: 31, gord: 0.9, fibra: 1.8 },
  { nome: 'Purê de batata', kcal: 105, prot: 2, carb: 17, gord: 3.5, fibra: 1.5 },
  { nome: 'Mandioca cozida', kcal: 125, prot: 0.6, carb: 30, gord: 0.3, fibra: 1.8 },
  { nome: 'Batata doce cozida', kcal: 86, prot: 1.6, carb: 20, gord: 0.1, fibra: 3 },
  { nome: 'Batata inglesa cozida', kcal: 87, prot: 1.9, carb: 20, gord: 0.1, fibra: 1.8 },
  { nome: 'Abóbora cozida', kcal: 26, prot: 1, carb: 6.5, gord: 0.1, fibra: 0.5 },
  { nome: 'Angu', kcal: 110, prot: 2.5, carb: 23, gord: 1, fibra: 1.6 },
  { nome: 'Frango ensopado', kcal: 180, prot: 25, carb: 3, gord: 7, fibra: 0.5 },
  { nome: 'Frango grelhado (peito)', kcal: 165, prot: 31, carb: 0, gord: 3.6, fibra: 0 },
  { nome: 'Frango com quiabo', kcal: 175, prot: 22, carb: 6, gord: 7, fibra: 2 },
  { nome: 'Carne cozida', kcal: 220, prot: 27, carb: 2, gord: 11, fibra: 0 },
  { nome: 'Carne moída', kcal: 250, prot: 26, carb: 0, gord: 17, fibra: 0 },
  { nome: 'Carne bovina magra', kcal: 219, prot: 26, carb: 0, gord: 12, fibra: 0 },
  { nome: 'Linguiça', kcal: 308, prot: 14, carb: 1, gord: 27, fibra: 0 },
  { nome: 'Ovo cozido', kcal: 155, prot: 13, carb: 1.1, gord: 11, fibra: 0 },
  { nome: 'Ovo frito', kcal: 196, prot: 14, carb: 0.8, gord: 15, fibra: 0 },
  { nome: 'Ora-pro-nóbis refogada', kcal: 60, prot: 4.5, carb: 8, gord: 1, fibra: 6 },
  { nome: 'Salada (alface, tomate)', kcal: 20, prot: 1, carb: 4, gord: 0.2, fibra: 1.5 },
  { nome: 'Brócolis cozido', kcal: 35, prot: 2.4, carb: 7, gord: 0.4, fibra: 3.3 },

  // Lanches / frutas
  { nome: 'Banana', kcal: 89, prot: 1.1, carb: 23, gord: 0.3, fibra: 2.6 },
  { nome: 'Maçã', kcal: 52, prot: 0.3, carb: 14, gord: 0.2, fibra: 2.4 },
  { nome: 'Mamão', kcal: 43, prot: 0.5, carb: 11, gord: 0.3, fibra: 1.7 },
  { nome: 'Laranja', kcal: 47, prot: 0.9, carb: 12, gord: 0.1, fibra: 2.4 },
  { nome: 'Rapadura', kcal: 380, prot: 0.5, carb: 95, gord: 0.1, fibra: 0 },
  { nome: 'Paçoca', kcal: 480, prot: 14, carb: 50, gord: 24, fibra: 5 },
  { nome: 'Amendoim torrado', kcal: 567, prot: 26, carb: 16, gord: 49, fibra: 8.5 },
  { nome: 'Doce de leite', kcal: 315, prot: 7, carb: 55, gord: 7, fibra: 0 },
  { nome: 'Iogurte natural', kcal: 61, prot: 3.5, carb: 4.7, gord: 3.3, fibra: 0 },
  { nome: 'Whey Protein (1 scoop ~30g)', kcal: 120, prot: 24, carb: 3, gord: 1.5, fibra: 0 },
  { nome: 'Azeite de oliva', kcal: 884, prot: 0, carb: 0, gord: 100, fibra: 0 },
  { nome: 'Castanha do Pará', kcal: 656, prot: 14, carb: 12, gord: 66, fibra: 7.5 },

  // Bebidas / chás
  { nome: 'Chá sem açúcar', kcal: 1, prot: 0, carb: 0.2, gord: 0, fibra: 0 },
  { nome: 'Chá com açúcar', kcal: 30, prot: 0, carb: 7.5, gord: 0, fibra: 0 },
  { nome: 'Chá verde', kcal: 1, prot: 0, carb: 0.2, gord: 0, fibra: 0 },
  { nome: 'Chá mate gelado', kcal: 25, prot: 0, carb: 6.2, gord: 0, fibra: 0 },
  { nome: 'Suco de laranja natural', kcal: 45, prot: 0.7, carb: 10, gord: 0.2, fibra: 0.2 },
  { nome: 'Refrigerante', kcal: 42, prot: 0, carb: 10.6, gord: 0, fibra: 0 },
  { nome: 'Cerveja', kcal: 43, prot: 0.5, carb: 3.6, gord: 0, fibra: 0 },

  // Fast food / menos saudáveis
  { nome: 'Pizza mussarela (fatia)', kcal: 266, prot: 11, carb: 33, gord: 10, fibra: 2 },
  { nome: 'Pizza calabresa (fatia)', kcal: 290, prot: 12, carb: 30, gord: 13, fibra: 2 },
  { nome: 'Pizza portuguesa (fatia)', kcal: 280, prot: 13, carb: 30, gord: 12, fibra: 2 },
  { nome: 'Hambúrguer caseiro', kcal: 295, prot: 17, carb: 24, gord: 14, fibra: 1.2 },
  { nome: 'Hambúrguer fast-food (Big)', kcal: 540, prot: 25, carb: 45, gord: 28, fibra: 3 },
  { nome: 'Cheeseburguer', kcal: 310, prot: 16, carb: 27, gord: 14, fibra: 1.5 },
  { nome: 'X-tudo', kcal: 480, prot: 22, carb: 38, gord: 26, fibra: 2 },
  { nome: 'Batata frita', kcal: 312, prot: 3.4, carb: 41, gord: 15, fibra: 3.8 },
  { nome: 'Batata frita (porção média 150g)', kcal: 468, prot: 5, carb: 62, gord: 22, fibra: 5.5 },
  { nome: 'Nuggets de frango', kcal: 296, prot: 15, carb: 19, gord: 19, fibra: 0.8 },
  { nome: 'Cachorro-quente', kcal: 247, prot: 10, carb: 18, gord: 15, fibra: 1.2 },
  { nome: 'Coxinha', kcal: 270, prot: 8, carb: 28, gord: 14, fibra: 1 },
  { nome: 'Pastel de carne (frito)', kcal: 320, prot: 9, carb: 30, gord: 18, fibra: 1.2 },
  { nome: 'Salgadinho de pacote', kcal: 530, prot: 6, carb: 55, gord: 32, fibra: 3 },
  { nome: 'Chocolate ao leite', kcal: 535, prot: 7, carb: 59, gord: 30, fibra: 3.4 },
  { nome: 'Sorvete cremoso', kcal: 207, prot: 3.5, carb: 24, gord: 11, fibra: 0.7 },
  { nome: 'Brigadeiro (unidade ~20g)', kcal: 85, prot: 1, carb: 13, gord: 3, fibra: 0.2 },
  { nome: 'Bolacha recheada', kcal: 480, prot: 5, carb: 70, gord: 20, fibra: 1.5 },
];

export interface Macros {
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
  fibras: number;
}

/** Valores do alimento para a quantidade informada (base da tabela: 100 g). */
export function calcMacros(food: Food, gramas: number): Macros {
  const r = gramas / 100;
  return {
    calorias: Math.round(food.kcal * r),
    proteinas: +(food.prot * r).toFixed(1),
    carboidratos: +(food.carb * r).toFixed(1),
    gorduras: +(food.gord * r).toFixed(1),
    fibras: +(food.fibra * r).toFixed(1),
  };
}
