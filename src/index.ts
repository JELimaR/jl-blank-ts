// =====================
// Tipos básicos
// =====================

type EventType =
  | "growth"
  | "crisis"
  | "collapse"
  | "conflict"
  | "market";

interface SimEvent {
  type: EventType;
  message: string;
  tick: number;
}

// =====================
// Cultura
// =====================

interface Culture {
  cooperation: number;
  compliance: number;
}

// =====================
// Segmento
// =====================

class Segment {
  size: number;
  productivity: number;
  need: number;
  culture: Culture;

  satisfaction: number;
  income: number;
  wealth: number;

  constructor(size: number, productivity: number, culture: Culture) {
    this.size = size;
    this.productivity = productivity;
    this.need = 1;

    this.culture = culture;

    this.satisfaction = 1;
    this.income = 0;
    this.wealth = 50;
  }

  produce(): number {
    const output = this.size * this.productivity * 0.5;
    this.income = output;
    return output;
  }

  payTaxes(taxRate: number): number {
    const effectiveRate = taxRate * this.culture.compliance;
    const taxes = this.income * effectiveRate;
    this.income -= taxes;
    return taxes;
  }

  receiveTransfer(amount: number) {
    this.income += amount;
  }

  // 🔥 compra comida en mercado
  buyFood(price: number, availableFood: number): number {
    const needed = this.size * this.need;

    // cuánto puede pagar
    const budget = this.income + this.wealth;
    const affordable = budget / price;

    const demand = Math.min(needed, affordable, availableFood);

    const cost = demand * price;

    // paga primero con income, luego wealth
    if (cost <= this.income) {
      this.income -= cost;
    } else {
      const remaining = cost - this.income;
      this.income = 0;
      this.wealth -= remaining;
    }

    this.satisfaction = demand / needed;

    // ahorro si sobra income
    if (this.income > 0) {
      this.wealth += this.income * 0.5;
      this.income *= 0.5;
    }

    return demand;
  }

  updatePopulation() {
    if (this.satisfaction > 0.9) {
      this.size *= 1.02;
    } else if (this.satisfaction < 0.5) {
      this.size *= 0.98;
    }
  }
}

// =====================
// Mercado
// =====================

class Market {
  price: number;

  constructor() {
    this.price = 1;
  }

  updatePrice(totalDemand: number, totalSupply: number) {
    if (totalSupply <= 0) {
      this.price *= 1.2;
      return;
    }

    const ratio = totalDemand / totalSupply;

    // ajuste suave
    this.price *= 1 + (ratio - 1) * 0.1;

    // límites
    this.price = Math.max(0.1, Math.min(this.price, 10));
  }
}

// =====================
// Polity
// =====================
class Polity {
  legitimacy: number;
  coercion: number;
  cohesion: number;

  government: Government;

  constructor() {
    this.legitimacy = 0.6;
    this.coercion = 0.5;
    this.cohesion = 0.6;

    this.government = new Government();
  }
}

class Government {
  taxRate: number;
  redistribution: number;
  treasury: number;

  constructor() {
    this.taxRate = 0.1;
    this.redistribution = 0.5;
    this.treasury = 0;
  }

  collectTaxes(segments: Segment[]) {
    let total = 0;
    segments.forEach(s => {
      total += s.payTaxes(this.taxRate);
    });
    this.treasury += total;
  }

  redistribute(segments: Segment[]) {
    const pool = this.treasury * this.redistribution;

    const totalPop = segments.reduce((sum, s) => sum + s.size, 0);

    segments.forEach(s => {
      const share = (s.size / totalPop) * pool;
      s.receiveTransfer(share);
    });

    this.treasury -= pool;
  }

  decide(conflictLevel: number) {
    if (conflictLevel > 0.6) {
      this.taxRate = Math.min(0.3, this.taxRate + 0.02);
      this.redistribution = Math.min(0.9, this.redistribution + 0.05);
    } else {
      this.taxRate = Math.max(0.05, this.taxRate - 0.01);
      this.redistribution = Math.max(0.3, this.redistribution - 0.02);
    }
  }
}

// =====================
// Región
// =====================

class Region {
  segments: Segment[];
  polity: Polity;
  market: Market;

  foodSupply: number;

  population: number;
  satisfaction: number;
  conflictLevel: number;

  constructor() {
    this.segments = [
      new Segment(50, 1.3, { cooperation: 0.7, compliance: 0.8 }),
      new Segment(50, 0.7, { cooperation: 0.4, compliance: 0.3 })
    ];

    this.polity = new Polity();
    this.market = new Market();

    this.foodSupply = 100;

    this.population = 100;
    this.satisfaction = 1;
    this.conflictLevel = 0;
  }

  produce() {
    let total = 0;
    this.segments.forEach(s => {
      total += s.produce();
    });
    this.foodSupply += total;
  }

  applyPolicy() {
    this.polity.government.collectTaxes(this.segments);
    this.polity.government.redistribute(this.segments);
  }

  marketStep() {
    let totalDemand = 0;
    const initialSupply = this.foodSupply;

    this.segments.forEach(s => {
      totalDemand += s.size * s.need;
    });

    // ajustar precio
    this.market.updatePrice(totalDemand, initialSupply);

    let remainingFood = initialSupply;

    this.segments.forEach(s => {
      const bought = s.buyFood(this.market.price, remainingFood);
      remainingFood -= bought;
    });

    this.foodSupply = remainingFood;
  }

  updatePopulation() {
    this.population = 0;
    this.segments.forEach(s => {
      s.updatePopulation();
      this.population += s.size;
    });
  }

  updateSatisfaction() {
    let total = 0;
    this.segments.forEach(s => {
      total += s.satisfaction * s.size;
    });
    this.satisfaction = total / this.population;
  }

  computeInequality(): number {
    const w = this.segments.map(s => s.wealth / s.size);
    return Math.max(...w) - Math.min(...w);
  }

  updateConflict() {
    const inequality = this.computeInequality();

    const satisfactionGap =
      Math.abs(this.segments[0].satisfaction - this.segments[1].satisfaction);

    const lowCooperation =
      1 -
      (this.segments[0].culture.cooperation +
        this.segments[1].culture.cooperation) /
        2;

    this.conflictLevel =
      inequality * 0.4 + satisfactionGap * 0.4 + lowCooperation * 0.2;
  }
}

// =====================
// Eventos
// =====================

class EventEngine {
  check(region: Region, tick: number): SimEvent[] {
    const events: SimEvent[] = [];

    if (region.market.price > 3) {
      events.push({ type: "market", message: "Inflación de alimentos", tick });
    }

    if (region.conflictLevel > 0.7) {
      events.push({ type: "conflict", message: "Conflicto social", tick });
    }

    if (region.satisfaction < 0.5) {
      events.push({ type: "crisis", message: "Crisis de subsistencia", tick });
    }

    return events;
  }
}

// =====================
// Simulación
// =====================

class Simulation {
  region: Region;
  eventEngine: EventEngine;
  tick: number;

  constructor() {
    this.region = new Region();
    this.eventEngine = new EventEngine();
    this.tick = 0;
  }

  step() {
    this.tick++;

    this.region.produce();
    this.region.polity.government.decide(this.region.conflictLevel);
    this.region.applyPolicy();
    this.region.marketStep();
    this.region.updatePopulation();
    this.region.updateSatisfaction();
    this.region.updateConflict();

    const events = this.eventEngine.check(this.region, this.tick);

    this.logState(events);
  }

  logState(events: SimEvent[]) {
    console.log(`\n--- Tick ${this.tick} ---`);
    console.log(`Price: ${this.region.market.price.toFixed(2)}`);
    console.log(`Food left: ${this.region.foodSupply.toFixed(2)}`);
    console.log(`Conflict: ${this.region.conflictLevel.toFixed(2)}`);

    this.region.segments.forEach((s, i) => {
      console.log(
        `Seg ${i} | size=${s.size.toFixed(1)} | wealth=${s.wealth.toFixed(
          1
        )} | sat=${s.satisfaction.toFixed(2)}`
      );
    });

    events.forEach(e => {
      console.log(`⚡ [${e.type}] ${e.message}`);
    });
  }

  run(steps: number) {
    for (let i = 0; i < steps; i++) {
      this.step();
    }
  }
}

// =====================
// Ejecutar
// =====================

const sim = new Simulation();
sim.run(50);