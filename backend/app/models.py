from datetime import date, datetime
from sqlalchemy import Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import relationship
from .database import Base


class Dimension(Base):
    __tablename__ = "dimensiones"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(100), unique=True, nullable=False)
    descripcion = Column(Text)
    activa = Column(Boolean, nullable=False, default=True)

    actividades = relationship("Actividad", back_populates="dimension")


class Coordinacion(Base):
    __tablename__ = "coordinaciones"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(150), unique=True, nullable=False)
    activa = Column(Boolean, nullable=False, default=True)

    coberturas = relationship("Cobertura", back_populates="coordinacion")


class Programa(Base):
    __tablename__ = "programas"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(150), unique=True, nullable=False)
    activo = Column(Boolean, nullable=False, default=True)
    # Sin coordinacion_id en la BD real

    coberturas = relationship("Cobertura", back_populates="programa")


class Actividad(Base):
    __tablename__ = "actividades"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(150), nullable=False)
    objetivo = Column(Text, nullable=False)
    fecha = Column(Date, nullable=False)
    tipo = Column(String(100), nullable=False)
    dimension_id = Column(Integer, ForeignKey("dimensiones.id", ondelete="RESTRICT"), nullable=False)

    dimension = relationship("Dimension", back_populates="actividades")
    coberturas = relationship("Cobertura", back_populates="actividad", cascade="all, delete-orphan")


class Cobertura(Base):
    __tablename__ = "coberturas"

    id = Column(Integer, primary_key=True)
    actividad_id = Column(Integer, ForeignKey("actividades.id", ondelete="RESTRICT"), nullable=False)
    aprendices_impactados = Column(Integer, nullable=False, default=0)
    fichas_impactadas = Column(Integer, nullable=False, default=0)
    coordinacion_id = Column(Integer, ForeignKey("coordinaciones.id", ondelete="RESTRICT"), nullable=False)
    programa_id = Column(Integer, ForeignKey("programas.id", ondelete="RESTRICT"), nullable=False)

    __table_args__ = (
        CheckConstraint("aprendices_impactados >= 0", name="chk_aprendices"),
        CheckConstraint("fichas_impactadas >= 0", name="chk_fichas"),
    )

    actividad = relationship("Actividad", back_populates="coberturas")
    coordinacion = relationship("Coordinacion", back_populates="coberturas")
    programa = relationship("Programa", back_populates="coberturas")


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(150), nullable=False)
    correo = Column(String(150), unique=True, nullable=False)
    rol = Column(String(50), nullable=False)  # bienestar | coordinador | administrador
