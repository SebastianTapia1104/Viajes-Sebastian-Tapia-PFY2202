import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import { esOfertas } from '../api/validacion';
import { OFERTAS_POR_DESTINO } from '../graphql/ofertas';
import { Alerta, Esqueletos, EstadoCarga } from './Estados';
import { PanelHoteles, PanelVuelos } from './Paneles';

export function RutaDestino({ destinos, errorCusco = true, onAlternarErrorCusco }) {
  const { destinoId } = useParams();
  return (
    <DetalleDestino
      key={destinoId}
      destinos={destinos}
      destinoId={destinoId}
      errorCusco={errorCusco}
      onAlternarErrorCusco={onAlternarErrorCusco}
    />
  );
}

function DetalleDestino({ destinos, destinoId, errorCusco = true, onAlternarErrorCusco }) {
  const destino = destinos.find((item) => item.id === destinoId);
  const titulo = destino ? destino.nombre : 'Destino';
  const ubicacion = useLocation();
  const consulta = useQuery(OFERTAS_POR_DESTINO, {
    variables: { destinoId },
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  });
  const errorAnterior = useRef(errorCusco);
  const bloqueado = destinoId === 'cusco' && errorCusco;

  useEffect(() => {
    document.title = `${titulo} · Viajes Machapa`;
  }, [titulo]);

  useEffect(() => {
    const antes = errorAnterior.current;
    errorAnterior.current = errorCusco;
    if (bloqueado && !antes) {
      consulta.refetch();
    }
  }, [bloqueado, errorCusco, consulta]);

  const crudas = consulta.data && consulta.data.ofertas;
  const formatoValido = Boolean(crudas && crudas.destinoId === destinoId && esOfertas(crudas));
  // Con el error simulado activo no se muestran ofertas guardadas de una consulta anterior.
  const ofertas = formatoValido && !consulta.error && !bloqueado ? crudas : null;
  const formatoInvalido = Boolean(!consulta.error && !bloqueado && consulta.data && !formatoValido);
  const cargando = consulta.loading || (bloqueado && !consulta.error);
  const seccion = nombreSeccion(ubicacion.pathname);

  return (
    <section aria-busy={consulta.loading}>
      <p className="miga">
        <Link to="/">Inicio</Link>
        <span aria-hidden="true"> / </span>
        <span>{titulo}</span>
        {seccion && (
          <>
            <span aria-hidden="true"> / </span>
            <span>{seccion}</span>
          </>
        )}
      </p>

      <header className="cabecera-destino">
        <div>
          <p className="etiqueta">{destino ? `${destino.pais} · ${destino.region}` : 'Plan de viaje'}</p>
          <h2>{titulo}</h2>
          {destino && <p>{destino.resumen}</p>}
        </div>
        {destino && (
          <ul className="chips">
            {destino.actividades.map((actividad) => <li key={actividad}>{actividad}</li>)}
          </ul>
        )}
      </header>

      <nav className="subnav" aria-label="Opciones del destino">
        <NavLink to="." end>Resumen</NavLink>
        <NavLink to="vuelos">Vuelos{ofertas ? ` (${ofertas.vuelos.length})` : ''}</NavLink>
        <NavLink to="hoteles">Hoteles{ofertas ? ` (${ofertas.hoteles.length})` : ''}</NavLink>
      </nav>

      {cargando && ofertas && <EstadoCarga texto="Actualizando vuelos y hoteles..." />}
      {cargando && !ofertas && (
        <>
          <EstadoCarga texto="Cargando vuelos y hoteles..." />
          <Esqueletos cantidad={2} />
        </>
      )}

      {!cargando && !ofertas && consulta.error && (
        <Alerta
          titulo="No pudimos consultar este destino"
          mensaje={consulta.error.message}
          onRetry={() => consulta.refetch()}
        />
      )}

      {destinoId === 'cusco' && onAlternarErrorCusco && (
        <ControlErrorCusco
          activo={errorCusco}
          onAlternar={onAlternarErrorCusco}
          onConsultar={ofertas ? () => consulta.refetch() : null}
        />
      )}

      {!cargando && formatoInvalido && (
        <Alerta
          titulo="La respuesta no tiene el formato esperado"
          mensaje="Llegaron datos de vuelos u hoteles incompletos, así que no se muestran."
          onRetry={() => consulta.refetch()}
        />
      )}

      {ofertas && <Outlet context={{ ofertas, destinos, destinoId }} />}

      {!cargando && !ofertas && consulta.error && (
        <OtrasOpciones destinos={destinos} actual={destinoId} />
      )}
    </section>
  );
}

export function ResumenDestino() {
  const { ofertas } = useOutletContext();
  return (
    <div className="columnas">
      <section>
        <h3 className="bloque">Vuelos</h3>
        <PanelVuelos vuelos={ofertas.vuelos} />
      </section>
      <section>
        <h3 className="bloque">Hoteles</h3>
        <PanelHoteles hoteles={ofertas.hoteles} />
      </section>
    </div>
  );
}

export function VistaVuelos() {
  const { ofertas } = useOutletContext();
  return (
    <section>
      <h3 className="bloque">Vuelos</h3>
      <PanelVuelos vuelos={ofertas.vuelos} />
    </section>
  );
}

export function VistaHoteles() {
  const { ofertas } = useOutletContext();
  return (
    <section>
      <h3 className="bloque">Hoteles</h3>
      <PanelHoteles hoteles={ofertas.hoteles} />
    </section>
  );
}

function ControlErrorCusco({ activo, onAlternar, onConsultar }) {
  return (
    <div className="control-cusco">
      <p>
        {activo
          ? 'El error de Cusco está simulado. Desactívalo y pulsa Reintentar para recuperar sus vuelos y hoteles.'
          : 'El error simulado de Cusco está desactivado. Pulsa Reintentar para recuperar sus vuelos y hoteles.'}
      </p>
      <button type="button" aria-pressed={activo} onClick={onAlternar}>
        {activo ? 'Desactivar error simulado' : 'Activar error simulado'}
      </button>
      {onConsultar && (
        <button type="button" onClick={onConsultar}>Consultar de nuevo</button>
      )}
    </div>
  );
}

function OtrasOpciones({ destinos, actual }) {
  const otras = destinos.filter((destino) => destino.id !== actual).slice(0, 4);
  if (otras.length === 0) return null;
  return (
    <div className="alternativas">
      <p>Puedes continuar con otro destino:</p>
      <ul>
        {otras.map((destino) => (
          <li key={destino.id}>
            <Link to={`/destinos/${destino.id}`}>{destino.nombre}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function nombreSeccion(ruta) {
  if (ruta.endsWith('/vuelos')) return 'Vuelos';
  if (ruta.endsWith('/hoteles')) return 'Hoteles';
  return '';
}

export function NoEncontrada() {
  return (
    <section className="vacio">
      <h2>Esta página no existe</h2>
      <p>La dirección no corresponde a una sección de la agencia.</p>
      <Link to="/">Volver al inicio</Link>
    </section>
  );
}
