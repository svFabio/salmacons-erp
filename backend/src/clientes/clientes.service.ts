import { Injectable } from '@nestjs/common';
import { Cliente } from '@prisma/client';
import { ClientesRepository } from '../repositories/clientes.repository';
import { CrearClienteDto } from './dto/crear-cliente.dto';
import { ActualizarClienteDto } from './dto/actualizar-cliente.dto';
import {
  ClienteAlreadyExistsError,
  ClienteNotFoundError,
} from '../common/errors/app.error';

@Injectable()
export class ClientesService {
  constructor(private readonly clientesRepository: ClientesRepository) {}

  async findAll(): Promise<Cliente[]> {
    return this.clientesRepository.findAll();
  }

  async findById(id: string): Promise<Cliente> {
    const cliente = await this.clientesRepository.findById(id);
    if (!cliente) {
      throw new ClienteNotFoundError(id);
    }
    return cliente;
  }

  async create(dto: CrearClienteDto): Promise<Cliente> {
    const existente = await this.clientesRepository.findByNitCi(dto.nitCi);
    if (existente) {
      throw new ClienteAlreadyExistsError(dto.nitCi);
    }
    return this.clientesRepository.create(dto);
  }

  async update(id: string, dto: ActualizarClienteDto): Promise<Cliente> {
    await this.findById(id);
    if (dto.nitCi) {
      const existente = await this.clientesRepository.findByNitCi(dto.nitCi);
      if (existente && existente.id !== id) {
        throw new ClienteAlreadyExistsError(dto.nitCi);
      }
    }
    return this.clientesRepository.update(id, dto);
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    await this.clientesRepository.delete(id);
  }
}
