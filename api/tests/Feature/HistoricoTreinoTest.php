<?php

namespace Tests\Feature;

use App\Models\HistoricoTreino;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HistoricoTreinoTest extends TestCase
{
    use RefreshDatabase;

    public function test_lista_so_o_historico_do_usuario_logado_do_mais_recente_para_o_mais_antigo(): void
    {
        $usuario = User::factory()->create();
        $outroUsuario = User::factory()->create();

        HistoricoTreino::factory()->for($usuario)->create([
            'nome' => 'Saque flutuante por zonas',
            'data_execucao' => '2026-11-20 10:00:00',
        ]);
        HistoricoTreino::factory()->for($usuario)->create([
            'nome' => 'Deslocamento para bloqueio',
            'data_execucao' => '2026-11-25 18:30:00',
        ]);
        HistoricoTreino::factory()->for($outroUsuario)->create();

        $this->actingAs($usuario)
            ->getJson('/historico')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.nome', 'Deslocamento para bloqueio')
            ->assertJsonPath('data.1.nome', 'Saque flutuante por zonas');
    }

    public function test_sem_login_as_rotas_respondem_401(): void
    {
        $registro = HistoricoTreino::factory()->create();

        $this->getJson('/historico')->assertUnauthorized();
        $this->postJson('/historico', ['nome' => 'Saque', 'duracao_minutos' => 10])->assertUnauthorized();
        $this->deleteJson("/historico/{$registro->id}")->assertUnauthorized();

        $this->assertModelExists($registro);
    }

    public function test_data_execucao_usa_a_data_atual_quando_nao_informada(): void
    {
        $usuario = User::factory()->create();

        $registro = HistoricoTreino::create([
            'user_id' => $usuario->id,
            'nome' => 'Manchete na parede',
            'duracao_minutos' => 20,
        ])->refresh();

        $this->assertNotNull($registro->data_execucao);
    }

    public function test_apagar_o_usuario_apaga_o_historico_dele(): void
    {
        $registro = HistoricoTreino::factory()->create();

        $registro->user->delete();

        $this->assertModelMissing($registro);
    }

    public function test_registra_um_treino_concluido_para_o_usuario_logado(): void
    {
        $usuario = User::factory()->create();

        $this->actingAs($usuario)
            ->postJson('/historico', [
                'nome' => 'Aproximação e ataque',
                'duracao_minutos' => 40,
                'data_execucao' => '2026-12-03T21:15:00.000Z',
            ])
            ->assertCreated()
            ->assertJsonPath('data.nome', 'Aproximação e ataque')
            ->assertJsonPath('mensagem', 'Treino registrado no histórico!');

        $registro = HistoricoTreino::sole();
        $this->assertSame($usuario->id, $registro->user_id);
        $this->assertSame('2026-12-03 21:15:00', $registro->data_execucao->format('Y-m-d H:i:s'));
    }

    public function test_registrar_ignora_user_id_enviado_pelo_front(): void
    {
        $usuario = User::factory()->create();
        $outroUsuario = User::factory()->create();

        $this->actingAs($usuario)
            ->postJson('/historico', [
                'user_id' => $outroUsuario->id,
                'nome' => 'Defesa em mergulho',
                'duracao_minutos' => 15,
            ])
            ->assertCreated();

        $this->assertSame($usuario->id, HistoricoTreino::sole()->user_id);
    }

    public function test_registrar_exige_os_campos(): void
    {
        $this->actingAs(User::factory()->create())
            ->postJson('/historico', ['duracao_minutos' => 0])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['nome', 'duracao_minutos']);

        $this->assertDatabaseCount('historico_treino', 0);
    }

    public function test_mostra_um_registro_do_proprio_usuario(): void
    {
        $registro = HistoricoTreino::factory()->create(['nome' => 'Defesa em mergulho']);

        $this->actingAs($registro->user)
            ->getJson("/historico/{$registro->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $registro->id)
            ->assertJsonPath('data.nome', 'Defesa em mergulho');
    }

    public function test_registro_de_outro_usuario_retorna_403(): void
    {
        $registro = HistoricoTreino::factory()->create(['duracao_minutos' => 20]);
        $intruso = User::factory()->create();

        $this->actingAs($intruso)->getJson("/historico/{$registro->id}")->assertForbidden();
        $this->actingAs($intruso)->putJson("/historico/{$registro->id}", ['duracao_minutos' => 99])->assertForbidden();
        $this->actingAs($intruso)->deleteJson("/historico/{$registro->id}")->assertForbidden();

        $this->assertSame(20, $registro->fresh()->duracao_minutos);
    }

    public function test_registro_inexistente_retorna_404(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/historico/999')
            ->assertNotFound()
            ->assertJsonPath('message', 'Registro do histórico não encontrado.');
    }

    public function test_edita_um_registro_sem_trocar_o_dono(): void
    {
        $registro = HistoricoTreino::factory()->create(['duracao_minutos' => 20]);
        $outroUsuario = User::factory()->create();

        $this->actingAs($registro->user)
            ->putJson("/historico/{$registro->id}", [
                'duracao_minutos' => 35,
                'user_id' => $outroUsuario->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.duracao_minutos', 35);

        $registro->refresh();
        $this->assertSame(35, $registro->duracao_minutos);
        $this->assertNotSame($outroUsuario->id, $registro->user_id);
    }

    public function test_apaga_um_registro(): void
    {
        $registro = HistoricoTreino::factory()->create();

        $this->actingAs($registro->user)
            ->deleteJson("/historico/{$registro->id}")
            ->assertOk()
            ->assertJsonPath('mensagem', 'Registro removido do histórico!');

        $this->assertModelMissing($registro);
    }
}
