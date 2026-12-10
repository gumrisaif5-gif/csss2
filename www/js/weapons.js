'use strict';
// Weapon stats (original names/designs). rate = seconds between shots.
const WEAPONS = {
  pistol:  { id: 'pistol',  ar: 'مسدس فيكتور', name: 'Vector',    price: 0,    dmg: 26, rate: 0.17, mag: 12, reserve: 48,  reload: 1.3, auto: false, spread: 0.010, recoil: 0.020, pellets: 1, zoom: 0,   speed: 1.0,  head: 2.4, muzzle: 0.125, grip: [0, -0.07, -0.06], fore: [0, -0.1, -0.02], fpScale: 1.0, color: 0x2b2e34, accent: 0xe2742d },
  smg:     { id: 'smg',     ar: 'رشاش هورنت',  name: 'Hornet',    price: 1250, dmg: 17, rate: 0.068, mag: 30, reserve: 120, reload: 1.8, auto: true,  spread: 0.026, recoil: 0.011, pellets: 1, zoom: 0,   speed: 1.0,  head: 2.0, muzzle: 0.37,  grip: [0, -0.085, -0.07], fore: [0, -0.04, 0.2], fpScale: 0.95, color: 0x30343b, accent: 0x31b6c9 },
  rifle:   { id: 'rifle',   ar: 'بندقية رابتور', name: 'Raptor R7', price: 2700, dmg: 31, rate: 0.10, mag: 30, reserve: 90,  reload: 2.2, auto: true,  spread: 0.016, recoil: 0.016, pellets: 1, zoom: 1.5, speed: 0.92, head: 2.5, muzzle: 0.85,  grip: [0, -0.1, -0.11], fore: [0, -0.04, 0.3], fpScale: 0.85, color: 0x2c2f35, accent: 0xe2742d },
  shotgun: { id: 'shotgun', ar: 'شوتغن بومر',  name: 'Boomer',    price: 1800, dmg: 11, rate: 0.85, mag: 6,  reserve: 30,  reload: 2.8, auto: false, spread: 0.060, recoil: 0.040, pellets: 8, zoom: 0,   speed: 0.95, head: 1.5, muzzle: 0.78,  grip: [0, -0.09, -0.12], fore: [0, -0.05, 0.3], fpScale: 0.85, color: 0x30333a, accent: 0x7a4a26 },
  sniper:  { id: 'sniper',  ar: 'قناصة لونغشوت', name: 'Longshot',  price: 4000, dmg: 96, rate: 1.25, mag: 5,  reserve: 20,  reload: 3.1, auto: false, spread: 0.002, recoil: 0.060, pellets: 1, zoom: 4.0, speed: 0.85, head: 2.0, muzzle: 1.08,  grip: [0, -0.095, -0.15], fore: [0, -0.045, 0.3], fpScale: 0.8, color: 0x3a4633, accent: 0x15171a }
};
const WORDER = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'];
