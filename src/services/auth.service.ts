
import bcrypt from 'bcryptjs'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { User } from '../models/user.model.js'

interface RegisterData {
  name: string
  email: string
  password: string
}

interface LoginData {
  email: string
  password: string
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET

  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with a strong secret')
  }

  return secret
}

function createAccessToken(userId: string): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN || '15m') as SignOptions['expiresIn']

  return jwt.sign(
    {},
    getJwtSecret(),
    {
      subject: userId,
      expiresIn,
      algorithm: 'HS256',
    },
  )
}

export async function registerUser(data: RegisterData) {
  const existingUser = await User.exists({ email: data.email })

  if (existingUser) {
    const error = new Error('An account with this email already exists')
    Object.assign(error, { statusCode: 409 })
    throw error
  }

  if (Buffer.byteLength(data.password, 'utf8') > 72) {
    const error = new Error('Password must not exceed 72 bytes')
    Object.assign(error, { statusCode: 400 })
    throw error
  }

  const passwordHash = await bcrypt.hash(data.password, 12)

  const user = await User.create({
    name: data.name,
    email: data.email,
    passwordHash,
  })

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    token: createAccessToken(user.id),
  }
}

export async function loginUser(data: LoginData) {
  const user = await User.findOne({ email: data.email })
    .select('+passwordHash')
    .exec()

  if (!user) {
    throw new Error('Invalid email or password')
  }

  if (Buffer.byteLength(data.password, 'utf8') > 72) {
    throw new Error('Invalid email or password')
  }

  const passwordMatches = await bcrypt.compare(
    data.password,
    user.passwordHash,
  )

  if (!passwordMatches) {
    throw new Error('Invalid email or password')
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    token: createAccessToken(user.id),
  }
}
