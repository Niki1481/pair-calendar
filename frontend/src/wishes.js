function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const W_N = [
  "Пусть день получится спокойным и собранным.",
  "Маленький шаг сегодня — большой результат завтра.",
  "Пусть голова ясная, а дела — лёгкие.",
  "Пусть всё важное сложится правильно.",
  "Пусть будет больше времени на себя."
];

const W_A = [
  "Пусть день будет тёплым и мягким.",
  "Пусть всё радует — даже мелочи.",
  "Пусть у тебя будет чувство опоры и спокойствия.",
  "Пусть рядом окажутся нужные люди и слова.",
  "Пусть сегодня ты улыбнёшься чаще."
];

export function wishesFor(dayYYYYMMDD) {
  const n = hashStr("nikita:" + dayYYYYMMDD) % W_N.length;
  const a = hashStr("agnia:" + dayYYYYMMDD) % W_A.length;
  return { nikita: W_N[n], agnia: W_A[a] };
}

export function isAgniasBirthday(dayYYYYMMDD) {
  return dayYYYYMMDD.slice(5) === "03-23";
}
