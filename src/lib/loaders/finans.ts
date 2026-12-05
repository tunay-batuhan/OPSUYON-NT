import "server-only";
import type { Loader } from "./types";
import {
  loadTeklif, loadTeklifAyarlari, loadTeklifDuzenle, loadTeklifMaliyet, loadTeklifler, loadTekliflerKabuk, loadYeniTeklif,
} from "./finans-teklifler";
import {
  loadAvanslar, loadBordroEkle, loadBordroSablonu, loadBordrolar, loadBordrolarKabuk, loadMaasBordrosu, loadUcretTanimlari,
} from "./finans-bordrolar";
import { loadCariFaturalar, loadCariGiris, loadCariHesap, loadCariHesapKabuk, loadFaturalar } from "./finans-cari";
import { loadPuantaj, loadPuantajEkle, loadPuantajKabuk, loadSozlesmeler } from "./finans-puantaj";

/*
 * Finans ekranları (teklifler, bordrolar, cari hesap, faturalar, puantaj, sözleşmeler).
 * Loader'lar alan dosyalarında (finans-*.ts); eski panel sayfaları buradan içe aktarır.
 * Bölüm layout'larının verisi (sekmeler, erişim) "<bölüm>-kabuk" anahtarıyla.
 */
export * from "./finans-teklifler";
export * from "./finans-bordrolar";
export * from "./finans-cari";
export * from "./finans-puantaj";
export type { ServiceDocumentsData, CategoryDocumentsData } from "./finans-belgeler";

/** finans ekranlarının loader'ları: anahtar = /api/v1/veri/<anahtar> (ör. "teklifler/:id/duzenle"). */
export const LOADERS: Record<string, Loader> = {
  // Teklifler
  "teklifler-kabuk": () => loadTekliflerKabuk(),
  teklifler: (ctx) => loadTeklifler(ctx),
  "teklifler/yeni": () => loadYeniTeklif(),
  "teklifler/ayarlar": () => loadTeklifAyarlari(),
  "teklifler/maliyet": () => loadTeklifMaliyet(),
  "teklifler/:id": (ctx) => loadTeklif(ctx),
  "teklifler/:id/duzenle": (ctx) => loadTeklifDuzenle(ctx),
  // Bordrolar
  "bordrolar-kabuk": () => loadBordrolarKabuk(),
  bordrolar: (ctx) => loadBordrolar(ctx),
  "bordrolar/ekle": () => loadBordroEkle(),
  "bordrolar/maas": (ctx) => loadMaasBordrosu(ctx),
  "bordrolar/ucretler": (ctx) => loadUcretTanimlari(ctx),
  "bordrolar/sablon": (ctx) => loadBordroSablonu(ctx),
  "bordrolar/avans": (ctx) => loadAvanslar(ctx),
  // Cari Hesap ve Faturalar
  "cari-hesap-kabuk": () => loadCariHesapKabuk(),
  "cari-hesap": (ctx) => loadCariHesap(ctx),
  "cari-hesap/fatura-ekle": () => loadCariGiris(),
  "cari-hesap/tahsilat-ekle": () => loadCariGiris(),
  "cari-hesap/faturalar": () => loadCariFaturalar(),
  faturalar: () => loadFaturalar(),
  // Puantaj ve Sözleşmeler
  "puantaj-kabuk": () => loadPuantajKabuk(),
  puantaj: (ctx) => loadPuantaj(ctx),
  "puantaj/ekle": () => loadPuantajEkle(),
  sozlesmeler: (ctx) => loadSozlesmeler(ctx),
};
