export type EyeCode = 'OD' | 'OI';

export interface EyePrescription {
  esfera: string;
  cilindro: string;
  eje: string;
  add: string;
}

export interface Prescription {
  id: string;
  fecha: string; // ISO YYYY-MM-DD
  optometrista: string;
  od: EyePrescription;
  oi: EyePrescription;
  dp: string; // Ej: "62 mm" o "31 / 31 mm"
  observaciones: string;
}

export interface Patient {
  id: string;
  nombre: string;
  telefono: string;
  correo: string;
  fechaNacimiento: string;
  notas: string;
  creadoEn: string;
  recetas: Prescription[];
}

export type LabOrderStatus = 'En laboratorio' | 'Listo para entrega' | 'Entregado';

export type LabEyeSelection = 'AMBOS' | 'OD' | 'OI';

export interface LabOrder {
  id: string;
  folio: string; // LAB-001
  patientId: string;
  patientName: string;
  prescriptionId?: string;
  laboratorio?: string;
  ojo?: LabEyeSelection;
  tipoVision?: string;
  observacionMaterial?: string;
  dnpCercaOd?: string;
  dnpCercaOi?: string;
  dnpLejosOd?: string;
  dnpLejosOi?: string;
  alturaOd?: string;
  alturaOi?: string;
  armazon: string;
  tipoLente: string;
  tratamientos: string[];
  fechaCreacion: string;
  fechaPromesa: string;
  estatus: LabOrderStatus;
  notasTaller: string;
  precioEstimado: number;
  saleId?: string;
}

export type CatalogCategory = 'Armazón' | 'Mica' | 'Tratamiento' | 'Servicio';

export interface CatalogItem {
  id: string;
  categoria: CatalogCategory;
  nombre: string;
  detalle: string;
  precio: number;
  activo: boolean;
}

export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia';

export interface PaymentEntry {
  id: string;
  fecha: string;
  monto: number;
  metodo: PaymentMethod;
  nota?: string;
}

export interface CartItem {
  id: string;
  categoria: CatalogCategory;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
}

export interface SaleNote {
  id: string;
  folio: string; // OPT-0001
  fecha: string; // ISO timestamp
  patientId?: string;
  patientName: string;
  patientPhone?: string;
  patientEmail?: string;
  labOrderId?: string;
  labOrderFolio?: string;
  items: CartItem[];
  total: number;
  pagos: PaymentEntry[];
  anticipoInicial: number;
  totalPagado: number;
  saldoRestante: number;
  observaciones: string;
}

export interface OpticalSettings {
  nombreOptica: string;
  eslogan: string;
  rfc: string;
  direccion: string;
  telefono: string;
  whatsapp: string;
  prefijoFolio: string;
  siguienteFolio: number;
  siguienteFolioLab: number;
  pieTicket: string;
}

export type PrintFormat = '80mm' | 'carta';
export type AppView =
  | 'pacientes'
  | 'laboratorio'
  | 'pos'
  | 'notas'
  | 'citas'
  | 'transpositor'
  | 'ajustes';

export interface PublicOrderTracking {
  id: string;
  folio: string;
  relatedFolio?: string;
  tipoRegistro: 'laboratorio' | 'venta';
  estatus: LabOrderStatus | 'Venta registrada';
  clienteIniciales: string;
  resumenTrabajo: string;
  fechaCreacion: string;
  fechaPromesa?: string;
  actualizadoEn: string;
  opticaNombre: string;
  opticaWhatsapp: string;
  opticaDireccion: string;
}

export interface PublicCatalogItem {
  id: string;
  categoria: CatalogCategory;
  nombre: string;
  detalle: string;
}

export type AppointmentStatus =
  | 'pendiente'
  | 'confirmada'
  | 'completada'
  | 'cancelada';

export interface EyeExamAppointment {
  id: string;
  nombre: string;
  telefono: string;
  fechaPreferida: string;
  horarioPreferido: string;
  motivo: string;
  notas?: string;
  estatus: AppointmentStatus;
  creadoEn: string;
  actualizadoEn: string;
}

export type AccessRole = 'admin' | 'staff';

export type AccessStatus = 'pending' | 'approved' | 'rejected';

export interface AccessUserRecord {
  id: string; // correo electrónico normalizado en minúsculas
  email: string;
  displayName: string;
  uid?: string;
  role: AccessRole;
  status: AccessStatus;
  requestedAt: string;
  updatedAt: string;
  approvedBy?: string;
}

