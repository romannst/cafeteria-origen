import type { GraphQLResolveInfo } from 'graphql';
import type { UsuarioSesion, ProductoConPrecio, Comentario } from '../../tipos';
import type { ProductoMasVendidoResumen } from '../../services/reportes.service';
import type { Contexto } from '../contexto';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Omit<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type CambiosProducto = {
  activo?: InputMaybe<Scalars['Boolean']['input']>;
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramosCafe?: InputMaybe<Scalars['Int']['input']>;
  nombre?: InputMaybe<Scalars['String']['input']>;
  origen?: InputMaybe<Scalars['String']['input']>;
  precioBase?: InputMaybe<Scalars['Int']['input']>;
  precioPorGramo?: InputMaybe<Scalars['Int']['input']>;
  tamanio?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
};

export type EstadoPedido =
  | 'CANCELADO'
  | 'ENTREGADO'
  | 'EN_PREPARACION'
  | 'LISTO'
  | 'PENDIENTE';

export type FiltroProductos = {
  origen?: InputMaybe<Scalars['String']['input']>;
  precioMax?: InputMaybe<Scalars['Int']['input']>;
  texto?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
};

export type ItemPedido = {
  __typename?: 'ItemPedido';
  cantidad: Scalars['Int']['output'];
  producto: Producto;
  subtotal: Scalars['Int']['output'];
};

export type ItemPedidoInput = {
  cantidad: Scalars['Int']['input'];
  productoId: Scalars['ID']['input'];
};

export type Mesa = {
  __typename?: 'Mesa';
  id: Scalars['ID']['output'];
  numero: Scalars['Int']['output'];
  pedidos: Array<Pedido>;
};


export type MesaPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
};

export type Mutation = {
  __typename?: 'Mutation';
  actualizarProducto: Producto;
  cambiarEstadoPedido: Pedido;
  cambiarRol: Usuario;
  crearPedido: Pedido;
  crearProducto: Producto;
  crearResena: Resena;
  eliminarProducto: Producto;
  eliminarResena: Resena;
  login: Usuario;
  logout: Scalars['Boolean']['output'];
  probarConexion: Scalars['Boolean']['output'];
};


export type MutationActualizarProductoArgs = {
  cambios: CambiosProducto;
  id: Scalars['ID']['input'];
};


export type MutationCambiarEstadoPedidoArgs = {
  estado: EstadoPedido;
  id: Scalars['ID']['input'];
};


export type MutationCambiarRolArgs = {
  rol: Rol;
  usuarioId: Scalars['ID']['input'];
};


export type MutationCrearPedidoArgs = {
  input: NuevoPedidoInput;
};


export type MutationCrearProductoArgs = {
  datos: ProductoNuevo;
};


export type MutationCrearResenaArgs = {
  puntaje: Scalars['Int']['input'];
  texto: Scalars['String']['input'];
};


export type MutationEliminarProductoArgs = {
  id: Scalars['ID']['input'];
};


export type MutationEliminarResenaArgs = {
  id: Scalars['ID']['input'];
};


export type MutationLoginArgs = {
  contrasena: Scalars['String']['input'];
  usuario: Scalars['String']['input'];
};


export type MutationProbarConexionArgs = {
  host: Scalars['String']['input'];
};

export type NuevoPedidoInput = {
  items: Array<ItemPedidoInput>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
};

export type Pedido = {
  __typename?: 'Pedido';
  creadoEn: Scalars['String']['output'];
  estado: EstadoPedido;
  id: Scalars['ID']['output'];
  items: Array<ItemPedido>;
  mesa?: Maybe<Mesa>;
  total: Scalars['Int']['output'];
};

export type Producto = {
  __typename?: 'Producto';
  activo: Scalars['Boolean']['output'];
  descripcion: Scalars['String']['output'];
  gramosCafe?: Maybe<Scalars['Int']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  precio: Scalars['Int']['output'];
  tamanio?: Maybe<Scalars['String']['output']>;
  tipo: TipoProducto;
  variedad?: Maybe<Variedad>;
};

/** Producto más vendido del resumen. No es un `Producto`: no lleva precio actual. */
export type ProductoMasVendido = {
  __typename?: 'ProductoMasVendido';
  nombre: Scalars['String']['output'];
  productoId: Scalars['ID']['output'];
  unidades: Scalars['Int']['output'];
};

export type ProductoNuevo = {
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramosCafe?: InputMaybe<Scalars['Int']['input']>;
  nombre: Scalars['String']['input'];
  origen?: InputMaybe<Scalars['String']['input']>;
  precioBase: Scalars['Int']['input'];
  precioPorGramo?: InputMaybe<Scalars['Int']['input']>;
  tamanio?: InputMaybe<Scalars['String']['input']>;
  tipo: TipoProducto;
};

export type Query = {
  __typename?: 'Query';
  pedido?: Maybe<Pedido>;
  pedidos: Array<Pedido>;
  producto?: Maybe<Producto>;
  productos: Array<Producto>;
  reportePorOrigen: Array<ReporteOrigen>;
  resenas: Array<Resena>;
  resumenVentas: ResumenVentas;
  usuarios: Array<Usuario>;
  yo?: Maybe<Usuario>;
};


export type QueryPedidoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limite?: InputMaybe<Scalars['Int']['input']>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
  pagina?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryProductoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryProductosArgs = {
  filtro?: InputMaybe<FiltroProductos>;
};


export type QueryReportePorOrigenArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};

export type ReporteOrigen = {
  __typename?: 'ReporteOrigen';
  facturado: Scalars['Int']['output'];
  origen: Scalars['String']['output'];
  productos: Array<VentaProductoOrigen>;
  unidades: Scalars['Int']['output'];
};

export type Resena = {
  __typename?: 'Resena';
  autor: Scalars['String']['output'];
  creadaEn: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  puntaje: Scalars['Int']['output'];
  texto: Scalars['String']['output'];
};

/** Indicadores del panel de administración. */
export type ResumenVentas = {
  __typename?: 'ResumenVentas';
  facturacion: Scalars['Int']['output'];
  masVendido?: Maybe<ProductoMasVendido>;
  pedidos: Scalars['Int']['output'];
  ticketPromedio: Scalars['Int']['output'];
  unidadesPorTipo: Array<UnidadesPorTipo>;
};

export type Rol =
  | 'ADMIN'
  | 'BARISTA'
  | 'CLIENTE'
  | 'MOZO';

export type TipoProducto =
  | 'espresso'
  | 'filtrado'
  | 'pasteleria';

export type UnidadesPorTipo = {
  __typename?: 'UnidadesPorTipo';
  tipo: TipoProducto;
  unidades: Scalars['Int']['output'];
};

export type Usuario = {
  __typename?: 'Usuario';
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  rol: Rol;
  usuario: Scalars['String']['output'];
};

export type Variedad = {
  __typename?: 'Variedad';
  descripcion: Scalars['String']['output'];
  nombre: Scalars['String']['output'];
};

/** Una fila del detalle por producto de un origen, dentro del período pedido. */
export type VentaProductoOrigen = {
  __typename?: 'VentaProductoOrigen';
  nombre: Scalars['String']['output'];
  total: Scalars['Int']['output'];
  unidades: Scalars['Int']['output'];
};



export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = {
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  CambiosProducto: CambiosProducto;
  EstadoPedido: EstadoPedido;
  FiltroProductos: FiltroProductos;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPedido: ResolverTypeWrapper<Omit<ItemPedido, 'producto'> & { producto: ResolversTypes['Producto'] }>;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: ResolverTypeWrapper<Omit<Mesa, 'pedidos'> & { pedidos: Array<ResolversTypes['Pedido']> }>;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: ResolverTypeWrapper<Omit<Pedido, 'items' | 'mesa'> & { items: Array<ResolversTypes['ItemPedido']>, mesa?: Maybe<ResolversTypes['Mesa']> }>;
  Producto: ResolverTypeWrapper<ProductoConPrecio>;
  ProductoMasVendido: ResolverTypeWrapper<ProductoMasVendidoResumen>;
  ProductoNuevo: ProductoNuevo;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  ReporteOrigen: ResolverTypeWrapper<ReporteOrigen>;
  Resena: ResolverTypeWrapper<Comentario>;
  ResumenVentas: ResolverTypeWrapper<Omit<ResumenVentas, 'masVendido'> & { masVendido?: Maybe<ResolversTypes['ProductoMasVendido']> }>;
  Rol: Rol;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TipoProducto: TipoProducto;
  UnidadesPorTipo: ResolverTypeWrapper<UnidadesPorTipo>;
  Usuario: ResolverTypeWrapper<UsuarioSesion>;
  Variedad: ResolverTypeWrapper<Variedad>;
  VentaProductoOrigen: ResolverTypeWrapper<VentaProductoOrigen>;
};

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = {
  Boolean: Scalars['Boolean']['output'];
  CambiosProducto: CambiosProducto;
  FiltroProductos: FiltroProductos;
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  ItemPedido: Omit<ItemPedido, 'producto'> & { producto: ResolversParentTypes['Producto'] };
  ItemPedidoInput: ItemPedidoInput;
  Mesa: Omit<Mesa, 'pedidos'> & { pedidos: Array<ResolversParentTypes['Pedido']> };
  Mutation: Record<PropertyKey, never>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: Omit<Pedido, 'items' | 'mesa'> & { items: Array<ResolversParentTypes['ItemPedido']>, mesa?: Maybe<ResolversParentTypes['Mesa']> };
  Producto: ProductoConPrecio;
  ProductoMasVendido: ProductoMasVendidoResumen;
  ProductoNuevo: ProductoNuevo;
  Query: Record<PropertyKey, never>;
  ReporteOrigen: ReporteOrigen;
  Resena: Comentario;
  ResumenVentas: Omit<ResumenVentas, 'masVendido'> & { masVendido?: Maybe<ResolversParentTypes['ProductoMasVendido']> };
  String: Scalars['String']['output'];
  UnidadesPorTipo: UnidadesPorTipo;
  Usuario: UsuarioSesion;
  Variedad: Variedad;
  VentaProductoOrigen: VentaProductoOrigen;
};

export type ItemPedidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ItemPedido'] = ResolversParentTypes['ItemPedido']> = {
  cantidad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  producto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType>;
  subtotal?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type MesaResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Mesa'] = ResolversParentTypes['Mesa']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  numero?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<MesaPedidosArgs>>;
};

export type MutationResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = {
  actualizarProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationActualizarProductoArgs, 'cambios' | 'id'>>;
  cambiarEstadoPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCambiarEstadoPedidoArgs, 'estado' | 'id'>>;
  cambiarRol?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationCambiarRolArgs, 'rol' | 'usuarioId'>>;
  crearPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCrearPedidoArgs, 'input'>>;
  crearProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationCrearProductoArgs, 'datos'>>;
  crearResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, RequireFields<MutationCrearResenaArgs, 'puntaje' | 'texto'>>;
  eliminarProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationEliminarProductoArgs, 'id'>>;
  eliminarResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, RequireFields<MutationEliminarResenaArgs, 'id'>>;
  login?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'contrasena' | 'usuario'>>;
  logout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  probarConexion?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationProbarConexionArgs, 'host'>>;
};

export type PedidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Pedido'] = ResolversParentTypes['Pedido']> = {
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['EstadoPedido'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemPedido']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['Mesa']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type ProductoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Producto'] = ResolversParentTypes['Producto']> = {
  activo?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  gramosCafe?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precio?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  tamanio?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['Variedad']>, ParentType, ContextType>;
};

export type ProductoMasVendidoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ProductoMasVendido'] = ResolversParentTypes['ProductoMasVendido']> = {
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  productoId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type QueryResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = {
  pedido?: Resolver<Maybe<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<QueryPedidoArgs, 'id'>>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<QueryPedidosArgs>>;
  producto?: Resolver<Maybe<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductoArgs, 'id'>>;
  productos?: Resolver<Array<ResolversTypes['Producto']>, ParentType, ContextType, Partial<QueryProductosArgs>>;
  reportePorOrigen?: Resolver<Array<ResolversTypes['ReporteOrigen']>, ParentType, ContextType, Partial<QueryReportePorOrigenArgs>>;
  resenas?: Resolver<Array<ResolversTypes['Resena']>, ParentType, ContextType>;
  resumenVentas?: Resolver<ResolversTypes['ResumenVentas'], ParentType, ContextType>;
  usuarios?: Resolver<Array<ResolversTypes['Usuario']>, ParentType, ContextType>;
  yo?: Resolver<Maybe<ResolversTypes['Usuario']>, ParentType, ContextType>;
};

export type ReporteOrigenResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ReporteOrigen'] = ResolversParentTypes['ReporteOrigen']> = {
  facturado?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  origen?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  productos?: Resolver<Array<ResolversTypes['VentaProductoOrigen']>, ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type ResenaResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Resena'] = ResolversParentTypes['Resena']> = {
  autor?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  creadaEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  puntaje?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  texto?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type ResumenVentasResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['ResumenVentas'] = ResolversParentTypes['ResumenVentas']> = {
  facturacion?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  masVendido?: Resolver<Maybe<ResolversTypes['ProductoMasVendido']>, ParentType, ContextType>;
  pedidos?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  ticketPromedio?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  unidadesPorTipo?: Resolver<Array<ResolversTypes['UnidadesPorTipo']>, ParentType, ContextType>;
};

export type TipoProductoResolvers = { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' };

export type UnidadesPorTipoResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['UnidadesPorTipo'] = ResolversParentTypes['UnidadesPorTipo']> = {
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type UsuarioResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Usuario'] = ResolversParentTypes['Usuario']> = {
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  rol?: Resolver<ResolversTypes['Rol'], ParentType, ContextType>;
  usuario?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type VariedadResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['Variedad'] = ResolversParentTypes['Variedad']> = {
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
};

export type VentaProductoOrigenResolvers<ContextType = Contexto, ParentType extends ResolversParentTypes['VentaProductoOrigen'] = ResolversParentTypes['VentaProductoOrigen']> = {
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
};

export type Resolvers<ContextType = Contexto> = {
  ItemPedido?: ItemPedidoResolvers<ContextType>;
  Mesa?: MesaResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Pedido?: PedidoResolvers<ContextType>;
  Producto?: ProductoResolvers<ContextType>;
  ProductoMasVendido?: ProductoMasVendidoResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReporteOrigen?: ReporteOrigenResolvers<ContextType>;
  Resena?: ResenaResolvers<ContextType>;
  ResumenVentas?: ResumenVentasResolvers<ContextType>;
  TipoProducto?: TipoProductoResolvers;
  UnidadesPorTipo?: UnidadesPorTipoResolvers<ContextType>;
  Usuario?: UsuarioResolvers<ContextType>;
  Variedad?: VariedadResolvers<ContextType>;
  VentaProductoOrigen?: VentaProductoOrigenResolvers<ContextType>;
};

