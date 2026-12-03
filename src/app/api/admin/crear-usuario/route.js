import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

// Función para cifrar contraseña en formato compatible con Django (pbkdf2_sha256)
function hashPasswordDjango(password) {
    const iterations = 720000;
    const salt = crypto.randomBytes(12).toString('base64');
    const hash = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256').toString('base64');
    return `pbkdf2_sha256$${iterations}$${salt}$${hash}`;
}

export async function POST(request) {
    let connection;
    try {
        if (!process.env.DATABASE_URL) {
            return NextResponse.json(
                { message: 'DATABASE_URL no está configurada en el servidor.' },
                { status: 500 }
            );
        }

        const isAiven = process.env.DATABASE_URL.includes('aivencloud.com');
        connection = await mysql.createConnection({
            uri: process.env.DATABASE_URL,
            ...(isAiven ? { ssl: { rejectUnauthorized: false } } : {}),
        });

        const body = await request.json();
        const { id_rol, nombre_completo, username, email, password, telefono } = body;

        if (!id_rol || !nombre_completo || !email || !password) {
            return NextResponse.json(
                { message: 'El rol, nombre completo, correo y contraseña son obligatorios.' },
                { status: 400 }
            );
        }

        const passwordHash = hashPasswordDjango(password);
        const usernameFinal = username ? username.trim() : email.split('@')[0];

        const [result] = await connection.execute(
            `INSERT INTO usuarios (id_rol, nombre_completo, username, email, password_hash, telefono, estado) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                Number(id_rol),
                nombre_completo.trim(),
                usernameFinal,
                email.trim(),
                passwordHash,
                telefono ? telefono.trim() : null,
                'activo'
            ]
        );

        return NextResponse.json(
            { message: 'Usuario creado exitosamente por el Administrador.', id_usuario: result.insertId },
            { status: 201 }
        );

    } catch (error) {
        console.error('Error al crear usuario desde Admin:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return NextResponse.json(
                { message: 'El correo electrónico o el nombre de usuario ya se encuentran registrados.' },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { message: `Error en la base de datos: ${error.message || 'Error interno'}` },
            { status: 500 }
        );
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}