<?php

namespace Tests\Feature;

use App\Models\Meta;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MetaTest extends TestCase
{
    use RefreshDatabase;

    public function test_lista_so_as_metas_do_usuario_logado(): void
    {
        $usuario = User::factory()->create();
        $outroUsuario = User::factory()->create();

        Meta::create(['user_id' => $usuario->id, 'nome' => 'Treinar 3x na semana', 'quantidade' => 3]);
        Meta::create(['user_id' => $outroUsuario->id, 'nome' => 'Meta de outra pessoa', 'quantidade' => 5]);

        $this->actingAs($usuario)
            ->getJson('/metas')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.nome', 'Treinar 3x na semana');
    }

    public function test_sem_login_nao_acessa_as_metas(): void
    {
        $this->getJson('/metas')->assertUnauthorized();
        $this->postJson('/metas', ['nome' => 'Treinar', 'quantidade' => 3])->assertUnauthorized();
    }

    public function test_cadastra_uma_meta(): void
    {
        $usuario = User::factory()->create();

        $this->actingAs($usuario)
            ->postJson('/metas', ['nome' => 'Treinar 4x na semana', 'quantidade' => 4])
            ->assertCreated()
            ->assertJsonPath('data.nome', 'Treinar 4x na semana');

        $this->assertDatabaseHas('metas', [
            'user_id' => $usuario->id,
            'nome' => 'Treinar 4x na semana',
            'quantidade' => 4,
        ]);
    }

    public function test_cadastro_valida_os_campos(): void
    {
        $usuario = User::factory()->create();

        $this->actingAs($usuario)
            ->postJson('/metas', ['nome' => '', 'quantidade' => 10])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['nome', 'quantidade']);
    }

    public function test_altera_uma_meta(): void
    {
        $usuario = User::factory()->create();
        $meta = Meta::create(['user_id' => $usuario->id, 'nome' => 'Treinar 2x', 'quantidade' => 2]);

        $this->actingAs($usuario)
            ->putJson("/metas/{$meta->id}", ['nome' => 'Treinar 5x', 'quantidade' => 5])
            ->assertOk();

        $this->assertDatabaseHas('metas', ['id' => $meta->id, 'nome' => 'Treinar 5x', 'quantidade' => 5]);
    }

    public function test_exclui_uma_meta(): void
    {
        $usuario = User::factory()->create();
        $meta = Meta::create(['user_id' => $usuario->id, 'nome' => 'Treinar 3x', 'quantidade' => 3]);

        $this->actingAs($usuario)
            ->deleteJson("/metas/{$meta->id}")
            ->assertOk();

        $this->assertDatabaseMissing('metas', ['id' => $meta->id]);
    }

    public function test_nao_mexe_na_meta_de_outro_usuario(): void
    {
        $usuario = User::factory()->create();
        $meta = Meta::create(['user_id' => User::factory()->create()->id, 'nome' => 'Treinar 3x', 'quantidade' => 3]);

        $this->actingAs($usuario)
            ->putJson("/metas/{$meta->id}", ['nome' => 'Mudei', 'quantidade' => 1])
            ->assertForbidden();

        $this->actingAs($usuario)
            ->deleteJson("/metas/{$meta->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('metas', ['id' => $meta->id, 'nome' => 'Treinar 3x']);
    }
}
