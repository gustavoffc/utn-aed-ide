/**
 * Ejemplos Didácticos Pre-cargados para Algoritmos y Estructuras de Datos (UTN FRRe)
 */

const AED_EXAMPLES = {
  contador_basico: {
    title: '1. Contador y Ciclos (c := c + 1)',
    description: 'Demuestra ejecución paso a paso, ciclo MIENTRAS, acumulador y condicional SI..ENTONCES..SINO..FIN_SI.',
    code: `ACCION ContadorYPromedio ES
AMBIENTE
   c: ENTERO
   nro: ENTERO
   suma: ENTERO
   promedio: REAL

ALGORITMO
   c := 0
   suma := 0
   ESCRIBIR("=== Inicio de Ejecución ===")
   
   MIENTRAS c < 5 HACER
      c := c + 1
      nro := c * 10
      suma := suma + nro
      ESCRIBIR("Paso:", c, "- Número generado:", nro, "- Suma parcial:", suma)
   FIN_MIENTRAS

   promedio := suma / c
   ESCRIBIR("--- Resultado Final ---")
   ESCRIBIR("Total de iteraciones c =", c)
   ESCRIBIR("Suma total =", suma)
   ESCRIBIR("Promedio =", promedio)

   SI promedio >= 25 ENTONCES
      ESCRIBIR("El promedio es SUPERIOR al objetivo.")
   SINO
      ESCRIBIR("El promedio es MENOR al objetivo.")
   FIN_SI
FIN_ACCION`,
    initialFiles: {},
    initialHeap: null
  },

  archivos_excel: {
    title: '2. Archivos Excel y Registros (Filtro de Aprobados)',
    description: 'Lee una planilla de alumnos desde Excel, procesa secuencialmente fila por fila y graba los aprobados en un nuevo archivo Excel de salida.',
    code: `ACCION FiltrarAlumnosAprobados ES
AMBIENTE
   Reg_Alu = REGISTRO
      Legajo: ENTERO
      Nombre: CADENA
      Nota: ENTERO
   FIN_REGISTRO

   Arch_Alumnos: ARCHIVO DE Reg_Alu
   Arch_Aprobados: ARCHIVO DE Reg_Alu
   reg: Reg_Alu
   cant_aprobados: ENTERO
   cant_total: ENTERO

ALGORITMO
   ABRIR E/ (Arch_Alumnos)
   ABRIR /S (Arch_Aprobados)
   cant_aprobados := 0
   cant_total := 0

   ESCRIBIR("Iniciando procesamiento de archivo Excel de alumnos...")

   MIENTRAS NO FDA(Arch_Alumnos) HACER
      LEER(Arch_Alumnos, reg)
      cant_total := cant_total + 1
      ESCRIBIR("Procesando alumno:", reg.Nombre, "- Nota:", reg.Nota)

      SI reg.Nota >= 6 ENTONCES
         GRABAR(Arch_Aprobados, reg)
         cant_aprobados := cant_aprobados + 1
         ESCRIBIR("--> ¡Aprobado! Guardado en Arch_Aprobados.xlsx")
      FIN_SI
   FIN_MIENTRAS

   CERRAR(Arch_Alumnos)
   CERRAR(Arch_Aprobados)

   ESCRIBIR("=== Resumen de Cierre de Archivo ===")
   ESCRIBIR("Total de alumnos leídos:", cant_total)
   ESCRIBIR("Total de aprobados guardados:", cant_aprobados)
FIN_ACCION`,
    initialFiles: {
      Arch_Alumnos: {
        headers: ['Legajo', 'Nombre', 'Nota'],
        rows: [
          [101, 'Fernández Gustavo', 9],
          [102, 'Gómez Lucas', 4],
          [103, 'Romero Sofía', 8],
          [104, 'Benítez Matías', 5],
          [105, 'Álvarez Camila', 10],
          [106, 'Díaz Joaquín', 7]
        ]
      },
      Arch_Aprobados: {
        headers: ['Legajo', 'Nombre', 'Nota'],
        rows: []
      }
    },
    initialHeap: null
  },

  listas_insercion: {
    title: '3. Listas Enlazadas: Inserción Ordenada (Heap Excel 3 Col)',
    description: 'Algoritmo exacto de teoría UTN FRRe. Modela el Heap como tabla de 3 columnas fijas (Dirección, Dato, prox) mostrando cómo se rompe la secuencialidad física.',
    code: `ACCION InsercionOrdenadaLista ES
AMBIENTE
   Prim, P, Q, A: PUNTERO A NODO
   valor: ENTERO
   Nodo = REGISTRO
      dato: ENTERO
      prox: PUNTERO A NODO
   FIN_REGISTRO

ALGORITMO
   Prim := NIL
   A := NIL

   // 1. Insertar primer elemento: 20
   valor := 20
   NUEVO(P)
   P^.dato := valor
   P^.prox := Prim
   Prim := P
   ESCRIBIR("Insertado nodo:", valor, "en dirección:", P, "como Cabecera Prim")

   // 2. Insertar elemento mayor al final: 50
   valor := 50
   NUEVO(P)
   P^.dato := valor
   P^.prox := NIL
   // El primer nodo (Prim) ahora apunta al nuevo nodo P
   Prim^.prox := P
   ESCRIBIR("Insertado nodo:", valor, "al final en dirección:", P)

   // 3. Insertar elemento intermedio: 35 (entre 20 y 50)
   valor := 35
   NUEVO(P)
   P^.dato := valor
   // Enlazamos: 35 apunta a 50, y 20 apunta a 35
   P^.prox := Prim^.prox
   Prim^.prox := P
   ESCRIBIR("Insertado nodo intermedio:", valor, "en dirección:", P)
   ESCRIBIR("¡Observá cómo la tabla de Heap y las flechas reflejan el orden lógico!")
FIN_ACCION`,
    initialFiles: {},
    initialHeap: {
      pointers: { Cabecera: 'NIL', Prim: 'NIL' },
      nodes: []
    }
  },

  listas_busqueda_borrado: {
    title: '4. Listas Enlazadas: Búsqueda y Eliminación (DISPONER)',
    description: 'Demuestra eliminación de un nodo intermedio, reconexión de punteros y liberación de memoria en el Heap con DISPONER(P).',
    code: `ACCION EliminarDeLista ES
AMBIENTE
   Prim, P, Q, Ant: PUNTERO A NODO
   valorABorrar: ENTERO

ALGORITMO
   // Partimos de la lista precargada: 1001("Ana")->1003("Betina")->1002("Carlos")
   Prim := 1001
   valorABorrar := 1003 // Queremos eliminar a Betina (nodo 1003)
   ESCRIBIR("Buscando nodo a eliminar con ID:", valorABorrar)

   Ant := NIL
   Q := Prim

   MIENTRAS (Q <> NIL) Y (Q <> valorABorrar) HACER
      Ant := Q
      Q := Q^.prox
   FIN_MIENTRAS

   SI Q = NIL ENTONCES
      ESCRIBIR("Nodo no encontrado en la lista.")
   SINO
      ESCRIBIR("Nodo encontrado en dirección:", Q)
      SI Ant = NIL ENTONCES
         Prim := Q^.prox
      SINO
         // El anterior salta directamente al prox del que vamos a borrar
         Ant^.prox := Q^.prox
      FIN_SI

      P := Q
      DISPONER(P)
      ESCRIBIR("Nodo", valorABorrar, "eliminado y memoria liberada con DISPONER(P).")
   FIN_SI
FIN_ACCION`,
    initialFiles: {},
    initialHeap: {
      pointers: { Cabecera: 1001, Prim: 1001 },
      nodes: [
        { id: 1001, dato: 'Ana', prox: 1003, active: true },
        { id: 1002, dato: 'Carlos', prox: 'NIL', active: true },
        { id: 1003, dato: 'Betina', prox: 1002, active: true }
      ]
    }
  },

  corte_de_control: {
    title: '5. Corte de Control Clásico (Parcial AED)',
    description: 'Algoritmo de parcial: archivo de ventas ordenado por Sucursal con subtotales por grupo y total general.',
    code: `ACCION CorteDeControlVentas ES
AMBIENTE
   Reg_Venta = REGISTRO
      Sucursal: ENTERO
      Vendedor: CADENA
      Importe: ENTERO
   FIN_REGISTRO

   Arch_Ventas: ARCHIVO DE Reg_Venta
   reg: Reg_Venta
   suc_ant: ENTERO
   subtotal_suc: ENTERO
   total_general: ENTERO

ALGORITMO
   ABRIR E/ (Arch_Ventas)
   total_general := 0

   SI NO FDA(Arch_Ventas) ENTONCES
      LEER(Arch_Ventas, reg)
      MIENTRAS NO FDA(Arch_Ventas) HACER
         suc_ant := reg.Sucursal
         subtotal_suc := 0
         ESCRIBIR(">>> INICIO SUCURSAL N°:", suc_ant)

         MIENTRAS (NO FDA(Arch_Ventas)) Y (reg.Sucursal = suc_ant) HACER
            subtotal_suc := subtotal_suc + reg.Importe
            ESCRIBIR("Venta de", reg.Vendedor, "- Importe:", reg.Importe)
            LEER(Arch_Ventas, reg)
         FIN_MIENTRAS

         ESCRIBIR("--- Subtotal Sucursal", suc_ant, "=", subtotal_suc, "---")
         total_general := total_general + subtotal_suc
      FIN_MIENTRAS
   FIN_SI

   CERRAR(Arch_Ventas)
   ESCRIBIR("=================================")
   ESCRIBIR("TOTAL GENERAL DE VENTAS:", total_general)
   ESCRIBIR("=================================")
FIN_ACCION`,
    initialFiles: {
      Arch_Ventas: {
        headers: ['Sucursal', 'Vendedor', 'Importe'],
        rows: [
          [1, 'González', 1500],
          [1, 'López', 2300],
          [1, 'Martínez', 1200],
          [2, 'Pérez', 3400],
          [2, 'Romero', 1800],
          [3, 'Fernández', 4200],
          [3, 'Suárez', 2900]
        ]
      }
    },
    initialHeap: null
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AED_EXAMPLES;
}
